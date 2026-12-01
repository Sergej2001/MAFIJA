import { BrowserAudioAdapter } from './audio/browser-adapter.js';
import { createPublicPlayer } from './audio/public-player.js';
import type { PublicScene } from './shared-audio/scenes.js';
import type { Category } from './shared-audio/preferences.js';

const state = document.querySelector<HTMLElement>('#audio-state')!;
const diagnostics = document.querySelector<HTMLElement>('#audio-diagnostics')!;
const unlock = document.querySelector<HTMLButtonElement>('#unlock')!;
const expire = document.querySelector<HTMLButtonElement>('#expire')!;
const stop = document.querySelector<HTMLButtonElement>('#stop-audio')!;
const controls = document.querySelector<HTMLFieldSetElement>('#audio-controls')!;
const language = document.querySelector<HTMLSelectElement>('#narrator-language')!;
const master = document.querySelector<HTMLInputElement>('#volume-master')!;
const categories = [...document.querySelectorAll<HTMLInputElement>('[data-category]')];
const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
let adapter: BrowserAudioAdapter | undefined;
let player: ReturnType<typeof createPublicPlayer> | undefined;
let analyser: AnalyserNode | undefined;
const samples = new Float32Array(2048);
let renew: number | undefined;
let monitor: number | undefined;
let attempt = 0;
let sequence = 0;
let latest: PublicScene['phase'] = 'WAITING';

function refresh() {
  const graph = adapter?.diagnostics();
  const playback = player?.diagnostics();
  let peak = 0;
  if (analyser) {
    analyser.getFloatTimeDomainData(samples);
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  }
  diagnostics.textContent = JSON.stringify({ graph, playback, peak }, null, 2);
  state.dataset.permitted = String(graph?.permitted === true);
  controls.disabled = expire.disabled = stop.disabled = !graph?.permitted;
}

function stopRenewal() {
  clearInterval(renew);
  renew = undefined;
}

function onStop() {
  stopRenewal();
  player?.stop();
  state.textContent = 'Audio je zaustavljen';
  refresh();
}

function setOptions() {
  player?.setLanguage(language.value === 'en' ? 'en' : 'sr');
  player?.setMaster(Number(master.value) / 100);
  for (const input of categories) player?.setVolume(input.dataset.category as Category, Number(input.value) / 100);
}

function show(phase: PublicScene['phase']) {
  if (phase !== latest) sequence++;
  latest = phase;
  const now = Date.now();
  const deadline = new Date(now + 30000).toISOString();
  player?.observe('isolated-audio-pilot', sequence, {
    phase, round: phase === 'WAITING' ? 0 : 1, winner: phase === 'GAME_OVER' ? 'TOWN' : null,
    votingDeadline: phase === 'VOTING' ? deadline : null,
    phaseDeadline: ['WAITING', 'NIGHT', 'GAME_OVER'].includes(phase) ? null : deadline,
    voteOutcome: phase === 'VOTE_RESULTS' ? 'ELIMINATED' : null,
  }, now);
  refresh();
}

unlock.addEventListener('click', async () => {
  if (!loopback) return;
  const revision = ++attempt;
  unlock.disabled = true;
  try {
    adapter?.dispose();
    const context = new AudioContext();
    analyser = context.createAnalyser();
    analyser.connect(context.destination);
    const local = new BrowserAudioAdapter(context, onStop, analyser);
    adapter = local;
    player = createPublicPlayer(local);
    if (!await local.unlock() || revision !== attempt || !local.arm(performance.now() + 5000)) {
      if (revision === attempt) state.textContent = 'Browser nije odobrio reprodukciju';
      return;
    }
    state.textContent = 'Audio je otključan · simulirana lokalna dozvola';
    setOptions();
    show('WAITING');
    renew = window.setInterval(() => {
      if (!local.arm(performance.now() + 5000)) local.revoke();
    }, 1000);
  } catch {
    if (revision === attempt) {
      adapter?.dispose();
      state.textContent = 'Browser nije odobrio reprodukciju';
    }
  } finally {
    if (revision === attempt) {
      unlock.disabled = false;
      refresh();
    }
  }
});
expire.addEventListener('click', stopRenewal);
stop.addEventListener('click', () => adapter?.revoke());
controls.addEventListener('input', setOptions);
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-audio-phase]')) {
  button.addEventListener('click', () => show(button.dataset.audioPhase as PublicScene['phase']));
}
window.addEventListener('pageshow', () => {
  unlock.disabled = !loopback;
  if (loopback) monitor ??= window.setInterval(refresh, 100);
  else state.textContent = 'Audio pilot je dostupan samo na loopback adresi';
});
window.addEventListener('pagehide', () => {
  attempt++;
  stopRenewal();
  adapter?.dispose();
  analyser?.disconnect();
  analyser = undefined;
  clearInterval(monitor);
  monitor = undefined;
});
