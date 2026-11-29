import { useLayoutEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Crypto from 'expo-crypto';
import type { RoomSession } from '../types/room';
import { localGrantDeadline } from './lease';
import type { AudioGrant } from './lease';
import type { AudioManager } from './manager';
import { roomAudioApi } from './roomAudioApi';
import type { AudioCommand, AudioStatus } from './roomAudioApi';

export function useRoomAudio(session: RoomSession | null, publicManager: AudioManager, privateManager: AudioManager, canUsePilot: boolean) {
  const [snapshot, setSnapshot] = useState<{ token: string; roomId: string; status: AudioStatus } | null>(null);
  const [pilotIdentity, setPilotIdentity] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [playing, setPlaying] = useState(false);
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
    let disposed = false;
    let foreground = AppState.currentState == null || AppState.currentState === 'active';
    let scope: AudioStatus | null = null;
    let current: AudioGrant | null = null;
    let deadline = 0;
    let inFlight = false;
    let withdrawalPending = false;
    let generation = 0;
    let pulse: ReturnType<typeof setTimeout> | undefined;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    let refreshQueued = false;
    const queuedCommands: AudioCommand[] = [];
    const requests = new AbortController();

    function stop() {
      generation++;
      clearTimeout(pulse);
      clearTimeout(expiry);
      publicManager.stopAll();
      privateManager.setOutputAllowed(true);
      setPlaying(false);
      const previous = current;
      current = null;
      deadline = 0;
      if (previous) void api.command(previous, { action: 'RELEASE', instanceId, epoch: previous.epoch }).catch(() => {});
      if (scope) void api.command(scope, { action: 'UNAVAILABLE', instanceId }).catch(() => {});
    }

    function apply(value: AudioStatus) {
      if (disposed || value.gameId !== gameId) return false;
      // All reads and mutations go through one in-flight request chain.
      scope = value;
      if (token && roomId) setSnapshot({ token, roomId, status: value });
      return true;
    }

    function playPulse() {
      const canStart = () => !disposed && foreground && current !== null && performance.now() + 1650 < deadline;
      if (!current || disposed || !foreground) return;
      const state = publicManager.diagnostics();
      if (canStart() && !state.players.length && !state.loading.length) void publicManager.play('MUSIC', 'voiceA', { canStart });
      pulse = setTimeout(playPulse, 1400);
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
          const result = await api.command(scope, action, requests.signal);
          if (!apply(result.status)) return;
          if (action.action === 'WITHDRAW') return;
          if (action.action === 'ACCEPT') withdrawalPending = false;
        } else {
          if (!apply(await api.read(requests.signal))) {
            if (current) stop();
            return;
          }
        }
        if (disposed || !foreground || generation !== requestGeneration || !scope) return;
        if (current && (scope.transferring || scope.activePlayerId !== playerId)) {
          stop();
          return;
        }
        const consent = scope.members.find(member => member.playerId === playerId)?.consent;
        if (!pilotReady || !consent || withdrawalPending) {
          if (current) stop();
          return;
        }

        const ready = await api.command(scope, { action: 'READY', instanceId }, requests.signal);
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
        const next = result.grant && localGrantDeadline(result.grant, sent, performance.now(), expected);
        if (!next || !result.grant || !apply(result.status)) {
          if (current) stop();
          return;
        }

        const starting = current === null;
        current = result.grant;
        deadline = next;
        clearTimeout(expiry);
        expiry = setTimeout(stop, Math.max(0, deadline - performance.now()));
        if (starting) {
          privateManager.setOutputAllowed(false);
          publicManager.setPlaysInSilentMode(true);
          setPlaying(true);
          playPulse();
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
      foreground = state === 'active';
      if (foreground) void refresh();
      else stop();
    });
    const interval = setInterval(() => { void refresh(); }, 2000);
    void refresh();
    return () => {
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
