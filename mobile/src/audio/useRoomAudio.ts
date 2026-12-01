import { useLayoutEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Crypto from 'expo-crypto';
import { ApiError } from '../services/roomApiError';
import type { RoomSession } from '../types/room';
import { createReadinessCommands, localGrantDeadline, tracePublicAudio as trace } from './lease';
import type { AudioGrant } from './lease';
import type { AudioManager } from './manager';
import { createEffectTimeline, createPublicEffectQueue } from './effects';
import { createScenePlayback } from './scenes';
import narrationIndex from './narrationIndex.json';
import { createBilingualNarrationTimeline, localizedNarrationKey } from './narration';
import { roomAudioApi } from './roomAudioApi';
import type { AudioCommand, AudioStatus } from './roomAudioApi';

export function useRoomAudio(session: RoomSession | null, publicManager: AudioManager, privateManager: AudioManager, canUsePilot: boolean, clockOffset: number) {
  const [snapshot, setSnapshot] = useState<{ token: string; roomId: string; status: AudioStatus } | null>(null);
  const [pilotIdentity, setPilotIdentity] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [playing, setPlaying] = useState(false);
  const offset = useRef(clockOffset);
  useLayoutEffect(() => { offset.current = clockOffset; }, [clockOffset]);
  const previousOwner = useRef<{ token: string; roomId: string; gameId: string | null; phase: string; at: number } | null>(null);
  const controls = useRef<{
    refresh(): void;
    send(action: AudioCommand): void;
    stop(): void;
  } | null>(null);
  const token = session?.sessionToken;
  const code = session?.room.code;
  const roomId = session?.room.id;
  const gameId = session?.room.gameId;
  const playerId = session?.playerId;
  const pilotKey = token && roomId ? JSON.stringify([token, roomId]) : null;
  const pilotReady = canUsePilot && pilotKey !== null && pilotIdentity === pilotKey;

  useLayoutEffect(() => {
    if (!token || !code || !roomId || !playerId || gameId === undefined) return;
    const api = roomAudioApi(code, token);
    const instanceId = Crypto.randomUUID();
    const readiness = createReadinessCommands(instanceId);
    let readinessSent = false;
    let disposed = false;
    let foreground = AppState.currentState == null || AppState.currentState === 'active';
    let scope: AudioStatus | null = null;
    let current: AudioGrant | null = null;
    let deadline = 0;
    let inFlight = false;
    let withdrawalPending = false;
    let generation = 0;
    let sceneTick: ReturnType<typeof setInterval> | undefined;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    let refreshQueued = false;
    const queuedCommands: AudioCommand[] = [];
    const requests = new AbortController();
    const scenes = createScenePlayback(publicManager,
      () => !disposed && foreground && current !== null && performance.now() < deadline,
      () => Date.now() + offset.current,
    );

    const timeline = createEffectTimeline();
    const narrator = createBilingualNarrationTimeline(narrationIndex);
    function observeNarration(status: AudioStatus, carry = false) {
      const clips = narrator.observe(status.contextId, status.scene, carry);
      if (clips === null) return;
      publicManager.stop('NARRATOR');
      const scene = status.scene;
      for (const choices of clips) {
        const remaining = () => {
          if (!current || !foreground || disposed || performance.now() >= deadline || !scope
            || scope.transferring || scope.contextId !== status.contextId
            || scope.scene.phase !== scene.phase || scope.scene.round !== scene.round) return 0;
          const end = scope.cinema && scope.scene.phase === 'NIGHT' ? null : scope.scene.phaseDeadline;
          return end ? (Date.parse(end) - (Date.now() + offset.current)) / 1000 : Infinity;
        };
        publicManager.enqueueNarration({
          resolve: () => localizedNarrationKey(choices, scope?.narratorLanguage === 'en' ? 'en' : 'sr', remaining()),
          canStart: key => localizedNarrationKey(choices, key.endsWith('-en') ? 'en' : 'sr', remaining()) === key,
        });
      }
    }
    let effectPhase = '';
    let priorDevice: { id: string; at: number; context: string } | undefined;
    const effects = createPublicEffectQueue(publicManager, () =>
      !disposed && foreground && current !== null && performance.now() < deadline
      && (scope?.scene.phase !== 'VOTING'
        || Date.parse(scope.scene.votingDeadline ?? '') - (Date.now() + offset.current) > 10000),
    );

    function observeEffects(status: AudioStatus, carry = false) {
      const phase = `${status.contextId}/${status.scene.round}/${status.scene.phase}`;
      if (effectPhase !== phase) {
        effects.reset();
        effectPhase = phase;
      }
      effects.enqueue(timeline.observe(status.contextId, status.scene,
        status.members.map(member => member.playerId), carry));
    }

    function reconcileSound() {
      if (scope?.scene.phase === 'VOTING' && Date.parse(scope.scene.votingDeadline ?? '') - (Date.now() + offset.current) <= 10000) {
        effects.reset();
      }
      scenes.reconcile();
      if (!scope?.cinema && timeline.tick(Date.now() + offset.current).nightWarning) effects.enqueue(['warning']);
    }

    function stop() {
      generation++;
      clearInterval(sceneTick);
      clearTimeout(expiry);
      effects.reset();
      publicManager.stop('NARRATOR');
      narrator.reset();
      timeline.reset();
      effectPhase = '';
      scenes.reset();
      privateManager.setOutputAllowed(true);
      setPlaying(false);
      const previous = current;
      current = null;
      deadline = 0;
      trace('players-stop-requested');
      if (previous) {
        trace('lease-release-request', previous.sequence);
        void api.command(previous, { action: 'RELEASE', instanceId, epoch: previous.epoch })
          .then(() => trace('lease-release-response')).catch(() => {});
      }
      if (scope && readinessSent) {
        const command = readiness('UNAVAILABLE', scope.revision);
        trace(command.action, command.readinessSequence);
        void api.command(scope, command).catch(() => {});
      }
    }

    function rememberOwner() {
      if (current && scope && token && roomId && gameId !== undefined && performance.now() < deadline) {
        previousOwner.current = { token, roomId, gameId, phase: scope.scene.phase, at: performance.now() };
      }
    }

    function apply(value: AudioStatus) {
      if (disposed || value.gameId !== gameId) return false;
      // All reads and mutations go through one in-flight request chain.
      scope = value;
      if (value.activePlayerId && value.activePlayerId !== playerId) {
        priorDevice = { id: value.activePlayerId, at: performance.now(), context: value.contextId };
      }
      if (token && roomId) setSnapshot({ token, roomId, status: value });
      return true;
    }

    async function refresh(action?: AudioCommand) {
      if (disposed || !foreground) return;
      if (inFlight) {
        if (action && queuedCommands.length < 4) queuedCommands.push(action);
        else refreshQueued = true;
        return;
      }
      inFlight = true;
      const requestGeneration = generation;
      let commandsFailed = false;
      try {
        if (action && !scope) return;
        if (action && scope) {
          let result;
          try {
            trace(action.action);
            result = await api.command(scope, action, requests.signal);
            trace(`${action.action}-response`);
          } catch (error) {
            if (error instanceof ApiError && (error.status === 403 || error.status === 409)
                && (['CANCEL_PROPOSAL', 'ACCEPT', 'DECLINE', 'SELECT', 'SELECT_TV', 'SET_CINEMA_MIX', 'SET_NARRATOR_LANGUAGE'].includes(action.action))) {
              commandsFailed = true;
              refreshQueued = true;
              return;
            }
            throw error;
          }
          if (disposed || generation !== requestGeneration || !foreground || !apply(result.status)) return;
          if (action.action === 'WITHDRAW') return;
          if (action.action === 'ACCEPT') withdrawalPending = false;
        } else {
          const result = await api.read(requests.signal);
          if (disposed || generation !== requestGeneration || !foreground) return;
          if (!apply(result)) {
            if (current) { rememberOwner(); stop(); }
            return;
          }
        }
        if (disposed || !foreground || generation !== requestGeneration || !scope) return;
        if (current && (performance.now() >= deadline || scope.transferring || scope.activePlayerId !== playerId)) {
          stop();
          return;
        }
        if (current) {
          observeNarration(scope);
          observeEffects(scope);
          scenes.observe(scope.contextId, scope.scene);
        }
        const consent = scope.members.find(member => member.playerId === playerId)?.consent;
        if (!pilotReady || !consent || withdrawalPending) {
          if (current) stop();
          return;
        }

        const readyCommand = readiness('READY', scope.revision);
        readinessSent = true;
        trace(readyCommand.action, readyCommand.readinessSequence);
        const ready = await api.command(scope, readyCommand, requests.signal);
        if (disposed || generation !== requestGeneration || !foreground || !apply(ready.status) || !scope) return;
        const audioStatus = ready.status;
        if (audioStatus.transferring || audioStatus.candidateId !== playerId) {
          if (current) stop();
          return;
        }

        const expected = { contextId: audioStatus.contextId, gameId: audioStatus.gameId, epoch: current?.epoch, sequence: current ? current.sequence + 1 : 0 };
        const sent = performance.now();
        const result = await api.command(audioStatus, { action: 'ACQUIRE', instanceId, epoch: expected.epoch,
          sequence: expected.sequence }, requests.signal);
        if (disposed || generation !== requestGeneration || !foreground) return;
        if (current && performance.now() >= deadline) { stop(); return; }
        const next = result.grant && localGrantDeadline(result.grant, sent, performance.now(), expected);
        if (!next || !result.grant || !apply(result.status)) {
          if (current) stop();
          return;
        }

        const starting = current === null;
        current = result.grant;
        deadline = next;
        clearTimeout(expiry);
        expiry = setTimeout(() => {
          trace('lease-expiry');
          stop();
        }, Math.max(0, deadline - performance.now()));
        trace(starting ? 'lease-grant' : 'lease-renew', result.grant.sequence);
        if (starting) {
          privateManager.setOutputAllowed(false);
          publicManager.setPlaysInSilentMode(true);
          setPlaying(true);
          trace('public-playback-enabled');
          sceneTick = setInterval(reconcileSound, 100);
        }
        const prior = starting ? previousOwner.current : null;
        if (starting) previousOwner.current = null;
        const carry = Boolean(prior && prior.token === token && prior.roomId === roomId && prior.gameId !== gameId
          && performance.now() - prior.at < 5000
          && ((prior.phase === 'WAITING' && result.status.scene.phase === 'ROLE_REVEAL')
            || (prior.phase === 'GAME_OVER' && result.status.scene.phase === 'WAITING')));
        observeNarration(result.status, carry);
        observeEffects(result.status, carry);
        scenes.observe(result.status.contextId, result.status.scene);
        if (starting && !carry && priorDevice?.context === result.status.contextId
          && performance.now() - priorDevice.at < 6000) {
          effects.enqueue(['deviceChanged']);
          priorDevice = undefined;
        }
      } catch {
        if (!disposed && generation === requestGeneration) {
          commandsFailed = Boolean(action);
          if (current) stop();
        }
      } finally {
        inFlight = false;
        if (!disposed) {
          if (action) setError(commandsFailed);
          const queued = queuedCommands.shift();
          if (queued) void refresh(queued);
          else if (refreshQueued) {
            refreshQueued = false;
            void refresh();
          }
        }
      }
    }

    publicManager.setScope(JSON.stringify([roomId, gameId, instanceId]));
    controls.current = {
      refresh: () => { void refresh(); },
      send: action => {
        if (action.action === 'WITHDRAW') {
          withdrawalPending = true;
          stop();
        }
        void refresh(action);
      },
      stop,
    };
    const subscription = AppState.addEventListener('change', state => {
      trace(`lifecycle-${state}`);
      foreground = state === 'active';
      if (foreground) void refresh();
      else stop();
    });
    const interval = setInterval(() => { void refresh(); }, 2000);
    void refresh();
    return () => {
      rememberOwner();
      disposed = true;
      requests.abort();
      clearInterval(interval);
      subscription.remove();
      stop();
      publicManager.setScope(null);
      controls.current = null;
    };
  }, [token, code, roomId, gameId, playerId, publicManager, privateManager, pilotReady]);

  const roomSnapshot = session?.room;
  useLayoutEffect(() => { controls.current?.refresh(); }, [roomSnapshot]);

  return {
    status: snapshot && snapshot.token === token && snapshot.roomId === roomId && snapshot.status.gameId === gameId
      ? snapshot.status : null,
    pilotReady, playing, error,
    send: (action: AudioCommand) => controls.current?.send(action),
    setPilotReady: (ready: boolean) => {
      if (!ready) controls.current?.stop();
      setPilotIdentity(ready && canUsePilot ? pilotKey : null);
    },
  };
}
