import { createRoomOutput } from './audio/room-output.js';
import { hideBoard, relabelBoard, showBoard, updateClock } from './board.js';
import { createProjectionCursor } from './projection.js';
import type { Snapshot } from './projection.js';

type Status = 'checking' | 'disconnected' | 'waiting' | 'connected' | 'declined'
  | 'expired' | 'revoked' | 'ready' | 'invalid' | 'limited' | 'conflict';
type Session = {
  state: 'WAITING' | 'CONNECTED' | 'DECLINED' | 'EXPIRED' | 'UNAUTHORIZED' | 'REVOKED';
  roomCode: string | null;
};

const copy = {
  sr: {
    checking: 'Provera veze…', disconnected: 'Server trenutno nije dostupan',
    waiting: 'Čeka se potvrda domaćina', connected: 'TV je povezan sa sobom',
    declined: 'Domaćin je odbio povezivanje', expired: 'Kod ili TV sesija je istekla',
    revoked: 'TV sesija je opozvana ili više ne važi', ready: 'Unesi kod sobe i TV kod',
    invalid: 'Kod sobe ili TV kod nije važeći', limited: 'Previše pokušaja. Sačekaj pre ponovnog pokušaja.',
    conflict: 'Povezivanje je već u toku', room: 'Kod sobe', pairing: 'TV kod', submit: 'Poveži TV',
    audioEnable: 'Otključaj TV zvuk', audioDisable: 'Isključi TV zvuk',
    audioUnlocking: 'Otključavanje TV zvuka', audioReady: 'TV je spreman. Izaberi ga na telefonu domaćina.',
    audioPlaying: 'TV reprodukuje javni zvuk', audioUnavailable: 'TV zvuk je trenutno nedostupan.',
    fullscreen: 'Ceo ekran', exitFullscreen: 'Izađi iz celog ekrana',
    fullscreenError: 'Ceo ekran trenutno nije dostupan.',
    language: 'English', languageLabel: 'Switch language to English',
  },
  en: {
    checking: 'Checking connection…', disconnected: 'The server is unavailable',
    waiting: 'Waiting for host approval', connected: 'TV connected to room',
    declined: 'The host declined pairing', expired: 'The code or TV session has expired',
    revoked: 'The TV session was revoked or is no longer valid', ready: 'Enter the room code and TV code',
    invalid: 'The room code or TV code is invalid', limited: 'Too many attempts. Wait before trying again.',
    conflict: 'Pairing is already in progress', room: 'Room code', pairing: 'TV code', submit: 'Pair TV',
    audioEnable: 'Unlock TV audio', audioDisable: 'Disable TV audio',
    audioUnlocking: 'Unlocking TV audio', audioReady: 'TV is ready. Select it on the host phone.',
    audioPlaying: 'TV is playing public audio', audioUnavailable: 'TV audio is currently unavailable.',
    fullscreen: 'Full screen', exitFullscreen: 'Exit full screen',
    fullscreenError: 'Full screen is currently unavailable.',
    language: 'Srpski', languageLabel: 'Promeni jezik na srpski',
  },
};

const connection = document.querySelector<HTMLParagraphElement>('#connection')!;
const form = document.querySelector<HTMLFormElement>('#pairing')!;
const roomInput = document.querySelector<HTMLInputElement>('#room-code')!;
const pairingInput = document.querySelector<HTMLInputElement>('#pair-code')!;
const submit = document.querySelector<HTMLButtonElement>('#submit')!;
const languageToggle = document.querySelector<HTMLButtonElement>('#language')!;
const fullscreen = document.querySelector<HTMLButtonElement>('#fullscreen')!;
const fullscreenError = document.querySelector<HTMLElement>('#fullscreen-error')!;
let language = localStorage.getItem('mafija-tv-language') === 'en' ? 'en' as const : 'sr' as const;
let status: Status = 'checking';
let connectedRoom: string | null = null;
let timer: number | undefined;
let running: AbortController | undefined;
let authorized = false;
let requestId = 0;
let clock: number | undefined;
const cursor = createProjectionCursor();
const audioButton = document.querySelector<HTMLButtonElement>('#tv-audio')!;
const audioState = document.querySelector<HTMLElement>('#tv-audio-state')!;
let audioMode: Parameters<Parameters<typeof createRoomOutput>[0]>[0] = 'locked';
const audio = createRoomOutput(value => { audioMode = value; renderAudio(); });

function renderAudio() {
  const t = copy[language];
  const active = audioMode === 'ready' || audioMode === 'playing';
  audioButton.hidden = status !== 'connected';
  audioButton.disabled = audioMode === 'unlocking';
  audioButton.textContent = active ? t.audioDisable : t.audioEnable;
  audioButton.setAttribute('aria-pressed', String(active));
  audioState.hidden = status !== 'connected' || audioMode === 'locked';
  audioState.dataset.mode = audioMode;
  audioState.textContent = ({
    locked: '', ready: t.audioReady, playing: t.audioPlaying,
    unlocking: t.audioUnlocking, unavailable: t.audioUnavailable,
  })[audioMode];
}

function render() {
  const t = copy[language];
  document.documentElement.lang = language === 'sr' ? 'sr-Latn' : 'en';
  connection.dataset.state = status;
  connection.textContent = connectedRoom ? `${t[status]} ${connectedRoom}` : t[status];
  form.hidden = status === 'waiting' || status === 'connected' || status === 'checking';
  submit.disabled = running !== undefined;
  document.querySelector('#room-label')!.textContent = t.room;
  document.querySelector('#pairing-label')!.textContent = t.pairing;
  submit.textContent = t.submit;
  languageToggle.textContent = t.language;
  languageToggle.setAttribute('aria-label', t.languageLabel);
  renderFullscreen();
  renderAudio();
}

function renderFullscreen() {
  const active = Boolean(document.fullscreenElement);
  fullscreen.hidden = !document.fullscreenEnabled && !active;
  fullscreen.textContent = active ? copy[language].exitFullscreen : copy[language].fullscreen;
  fullscreen.setAttribute('aria-pressed', String(active));
  fullscreenError.textContent = copy[language].fullscreenError;
}

function display(next: Status, room: string | null = null) {
  status = next;
  connectedRoom = room;
  render();
}

async function exchange(path: 'session' | 'pair' | 'snapshot', payload: object) {
  if (running) return;
  window.clearTimeout(timer);
  const startedAt = performance.now();
  const request = ++requestId;
  const controller = new AbortController();
  running = controller;
  render();
  try {
    const response = await fetch(`/api/cinema/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(3000)]),
      body: JSON.stringify(payload),
    });
    if (controller.signal.aborted) return;
    if (path === 'snapshot' && response.ok) {
      const next: Snapshot = await response.json();
      if (!controller.signal.aborted && cursor.apply(next, request)) {
        display('connected', next.state.roomCode);
        const received = performance.now();
        showBoard(next, language, received);
        audio.snapshot(next, received);
      }
    } else if (path === 'snapshot' && response.status === 401) {
      authorized = false;
      cursor.clear();
      hideBoard();
      audio.disconnect();
      display('revoked');
    } else if (response.ok || (path === 'session' && response.status === 401)) {
      const result: Session = await response.json();
      if (controller.signal.aborted) return;
      authorized = result.state === 'CONNECTED';
      if (result.state === 'UNAUTHORIZED') {
        if (status === 'waiting' || status === 'connected') display('revoked');
        else if (status === 'checking' || status === 'disconnected' || status === 'conflict') display('ready');
      } else {
        const showingPairError = status === 'invalid' || status === 'limited' || status === 'expired';
        if (!showingPairError || result.state === 'CONNECTED' || result.state === 'WAITING') {
          display(result.state.toLowerCase() as Status, result.roomCode);
        }
      }
    } else {
      const errors: Record<number, Status> = { 400: 'invalid', 404: 'invalid', 409: 'conflict', 410: 'expired', 429: 'limited' };
      if (!controller.signal.aborted) {
        if (path === 'snapshot') { hideBoard(); audio.disconnect(); }
        display(errors[response.status] ?? 'disconnected');
      }
    }
  } catch {
    if (!controller.signal.aborted) {
      hideBoard();
      audio.disconnect();
      display('disconnected');
    }
  } finally {
    if (running === controller && !controller.signal.aborted) {
      running = undefined;
      render();
      const period = authorized || status === 'waiting' || status === 'disconnected' ? 1000 : 5000;
      timer = window.setTimeout(poll, Math.max(0, period - (performance.now() - startedAt)));
    }
  }
}

function poll() {
  if (!document.hidden) void exchange(authorized ? 'snapshot' : 'session', {});
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const pairingCode = pairingInput.value.toUpperCase();
  pairingInput.value = '';
  void exchange('pair', { roomCode: roomInput.value, pairingCode });
});
languageToggle.addEventListener('click', () => {
  language = language === 'sr' ? 'en' : 'sr';
  localStorage.setItem('mafija-tv-language', language);
  render();
  relabelBoard(language);
});
fullscreen.addEventListener('click', async () => {
  fullscreenError.hidden = true;
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    fullscreenError.hidden = false;
  }
});
audioButton.addEventListener('click', () => void audio.toggle());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    poll();
    return;
  }
  audio.hide();
  window.clearTimeout(timer);
  running?.abort();
  running = undefined;
});
document.addEventListener('fullscreenchange', renderFullscreen);
window.addEventListener('pageshow', () => {
  poll();
  clock = window.setInterval(updateClock, 200);
});
window.addEventListener('online', poll);
window.addEventListener('pagehide', () => {
  audio.disconnect();
  window.clearTimeout(timer);
  window.clearInterval(clock);
  running?.abort();
  running = undefined;
});

export {};
