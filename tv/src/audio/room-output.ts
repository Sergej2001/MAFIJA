import { createReadinessCommands, localGrantDeadline } from '../shared-audio/lease.js';
import type { AudioGrant } from '../shared-audio/lease.js';
import type { Snapshot } from '../projection.js';
import { BrowserAudioAdapter } from './browser-adapter.js';
import { createPublicPlayer } from './public-player.js';

type Status = {
  generation: string; contextId: string; gameId: string | null; revision: number;
  active: boolean; candidate: boolean; draining: boolean; proposalId: string | null;
  narratorLanguage: 'sr' | 'en';
  mix: { master: number; music: number; ambience: number; effects: number; narrator: number };
};
type Result = { status: Status; grant: AudioGrant | null };
type Mode = 'locked' | 'unlocking' | 'ready' | 'playing' | 'unavailable';

function instanceId() {
  // getRandomValues is available on controlled LAN HTTP origins as well as loopback.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function createRoomOutput(changed: (mode: Mode) => void) {
  let adapter: BrowserAudioAdapter | undefined;
  let player: ReturnType<typeof createPublicPlayer> | undefined;
  let snapshot: { value: Snapshot; offset: number } | undefined;
  let scope: Status | undefined;
  let controller: AbortController | undefined;
  let timer: number | undefined;
  let grant: AudioGrant | undefined;
  let mode: Mode = 'locked';
  let instance = '';
  let readiness: ReturnType<typeof createReadinessCommands>;

  function display(next: Mode) {
    if (mode === next) return;
    mode = next;
    changed(next);
  }

  async function send(signal: AbortSignal, command?: object, basis = scope, keepalive = false) {
    const response = await fetch('/api/cinema/audio', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
      cache: 'no-store', redirect: 'error', keepalive, signal: AbortSignal.any([signal, AbortSignal.timeout(900)]),
      body: JSON.stringify(command && basis ? { command: { contextId: basis.contextId, gameId: basis.gameId, ...command } } : {}),
    });
    if (!response.ok) throw new Error(`Audio server: ${response.status}`);
    return (await response.json()) as Result;
  }

  function cut() {
    const wasPlaying = grant !== undefined;
    grant = undefined;
    adapter?.revoke();
    player?.stop();
    if (wasPlaying && controller) display('ready');
  }

  function disable(next: Mode = 'locked') {
    const active = controller;
    controller = undefined;
    active?.abort();
    window.clearTimeout(timer);
    cut();
    const latest = scope;
    scope = undefined;
    if (active && latest) {
      void send(new AbortController().signal, readiness('UNAVAILABLE', latest.revision), latest, true).catch(() => {});
    }
    adapter?.dispose();
    adapter = undefined;
    player = undefined;
    display(next);
  }

  function playSnapshot() {
    if (!snapshot || !grant || !scope || !adapter?.allowed()) return;
    const { value, offset } = snapshot;
    const s = value.state;
    if (grant.gameId !== s.gameId) return;
    player?.observe(`${value.cinemaGeneration}/${grant.contextId}`, value.audioSequence, {
      phase: s.phase, round: s.round, winner: s.winner, phaseDeadline: s.phase === 'NIGHT' ? null : s.deadline,
      votingDeadline: s.phase === 'VOTING' ? s.deadline : null,
      eliminated: s.morning?.eliminated.length, revived: s.morning?.revived.length,
      voteOutcome: s.ballot?.outcome ?? null,
    }, offset + performance.now());
  }

  async function cycle(active: AbortController) {
    if (active !== controller || document.hidden) return;
    const started = performance.now();
    try {
      if (!scope || scope.gameId !== snapshot?.value.state.gameId) {
        const result = await send(active.signal);
        if (active !== controller) return;
        if (result.status.generation !== snapshot?.value.cinemaGeneration) { disable(); return; }
        if (grant && grant.contextId !== result.status.contextId) cut();
        scope = result.status;
      }
      const ready = await send(active.signal, readiness('READY', scope.revision));
      if (active !== controller) return;
      if (ready.status.generation !== snapshot?.value.cinemaGeneration) { disable(); return; }
      scope = ready.status;
      if (grant && (scope.draining || !scope.active || grant.contextId !== scope.contextId)) cut();
      if (scope.proposalId) {
        const accepted = await send(active.signal, {
          action: 'ACCEPT', requestId: scope.proposalId, instanceId: instance, revision: scope.revision,
        });
        if (active !== controller) return;
        scope = accepted.status;
      }
      if (!scope.candidate || scope.draining || scope.gameId !== snapshot?.value.state.gameId) return;
      const expected = { contextId: scope.contextId, gameId: scope.gameId, epoch: grant?.epoch,
        sequence: grant ? grant.sequence + 1 : 0 };
      const sent = performance.now();
      const result = await send(active.signal, { action: 'ACQUIRE', instanceId: instance,
        epoch: expected.epoch, sequence: expected.sequence });
      if (active !== controller) return;
      if (result.status.generation !== snapshot?.value.cinemaGeneration) { disable(); return; }
      scope = result.status;
      const deadline = result.grant && localGrantDeadline(result.grant, sent, performance.now(), expected);
      if (!result.grant || !deadline || !scope.active || scope.draining
        || scope.gameId !== snapshot?.value.state.gameId || !adapter?.arm(deadline)) {
        cut();
        return;
      }
      grant = result.grant;
      player?.setLanguage(scope.narratorLanguage);
      player?.setMaster(scope.mix.master / 100);
      player?.setVolume('MUSIC', scope.mix.music / 100);
      player?.setVolume('AMBIENCE', scope.mix.ambience / 100);
      player?.setVolume('SOUND_EFFECTS', scope.mix.effects / 100);
      player?.setVolume('NARRATOR', scope.mix.narrator / 100);
      display('playing');
      playSnapshot();
    } catch (error) {
      if (active !== controller) return;
      // An ordinary revision race (cancelled proposal, context switch) is recovered
      // from a fresh status. Existing audio is silenced before retrying.
      if (error instanceof Error && error.message === 'Audio server: 409') {
        cut();
        scope = undefined;
      } else {
        disable('unavailable');
      }
    } finally {
      if (active === controller) timer = window.setTimeout(() => void cycle(active),
        Math.max(0, 900 - (performance.now() - started)));
    }
  }

  return {
    snapshot(value: Snapshot, receivedAt: number) {
      if (value.cinemaGeneration !== snapshot?.value.cinemaGeneration && snapshot) disable();
      if (grant && grant.gameId !== value.state.gameId) cut();
      snapshot = { value, offset: Date.parse(value.serverNow) - receivedAt };
      playSnapshot();
    },
    disconnect() {
      disable();
      snapshot = undefined;
    },
    async toggle() {
      if (controller) { disable(); return; }
      if (!snapshot || document.hidden) return;
      const active = new AbortController();
      controller = active;
      display('unlocking');
      try {
        instance = instanceId();
        readiness = createReadinessCommands(instance);
        adapter = new BrowserAudioAdapter(new AudioContext(), () => {
          // A native timeout or suspension must require a new gesture. Explicit
          // transfers call cut() first, leaving the silent TV available for selection.
          if (grant) disable();
          else player?.stop();
        });
        player = createPublicPlayer(adapter);
        if (!await adapter.unlock()) {
          if (active === controller) disable('unavailable');
          return;
        }
        if (active !== controller) return;
        display('ready');
        void cycle(active);
      } catch {
        if (active === controller) disable('unavailable');
      }
    },
    hide() { disable(); },
  };
}
