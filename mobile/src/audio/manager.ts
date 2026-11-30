import type { Category, Preferences } from './preferences';

type PlayOptions = {
  loop?: boolean; fadeMs?: number; crossfade?: boolean; canStart?: () => boolean;
  level?: number; onFinish?: () => void;
};

export type AudioSource = number | string;
export type Player = {
  play(): void;
  pause(): void;
  volume(value: number): void;
  release(): void;
  status?(): string;
};
export type AudioAdapter = {
  load(source: AudioSource, options: {
    loop: boolean;
    playsInSilentMode: boolean;
    signal: AbortSignal;
    ended(): void;
    failed(): void;
    interrupted(): void;
  }): Promise<Player>;
};

type Narration = string | { resolve(): string | undefined; canStart(key: string): boolean };

type Voice = {
  id: number;
  category: Category;
  key: string;
  playback: string;
  player: Player;
  gain: number;
  level: number;
  timer?: ReturnType<typeof setTimeout>;
};

export class AudioManager {
  private nextVoiceId = 0;
  private voices = new Set<Voice>();
  private loading = new Map<Category, AbortController>();
  private current = new Map<Category, Voice>();
  private narration: Narration[] = [];
  private duckGain = 1;
  private duckTimer?: ReturnType<typeof setTimeout>;
  private narrating = false;
  private scope: string | null = null;
  private active = true;
  private outputAllowed = true;
  private playsInSilentMode = false;
  private lastError: string | null = null;

  private adapter: AudioAdapter;
  private catalog: Readonly<Record<string, AudioSource>>;
  private preferences: Preferences;
  private readonly disableRevisions = new Map<Category, number>();
  private now: () => number;
  private readonly trace?: (event: string) => void;

  constructor(
    adapter: AudioAdapter,
    catalog: Readonly<Record<string, AudioSource>>,
    preferences: Preferences,
    now = () => performance.now(),
    trace?: (event: string) => void,
  ) {
    this.adapter = adapter;
    this.catalog = catalog;
    this.preferences = preferences;
    this.now = now;
    this.trace = trace;
  }

  setScope(scope: string | null) {
    if (scope === this.scope) return;
    this.scope = scope;
    this.stopAll();
  }

  setActive(active: boolean) {
    this.active = active;
    if (!active) this.stopAll();
  }

  setOutputAllowed(allowed: boolean) {
    this.outputAllowed = allowed;
    if (!allowed) this.stopAll();
  }

  setPlaysInSilentMode(enabled: boolean) {
    if (this.playsInSilentMode === enabled) return;
    this.stopAll();
    this.playsInSilentMode = enabled;
  }

  diagnostics() {
    return {
      playsInSilentMode: this.playsInSilentMode,
      status: !this.active ? 'Suspended' : !this.scope ? 'Idle' : 'Ready',
      players: [...this.voices].map(voice => ({
        id: voice.id, category: voice.category, key: voice.key, playback: voice.player.status?.() ?? voice.playback,
      })),
      loading: [...this.loading.keys()],
      narration: [...this.narration],
      lastError: this.lastError,
    };
  }

  setPreferences(preferences: Preferences) {
    for (const category of Object.keys(preferences) as (Category | 'vibration')[]) {
      if (category !== 'vibration' && this.preferences[category].enabled && !preferences[category].enabled) {
        this.disableRevisions.set(category, this.categoryDisableRevision(category) + 1);
      }
    }
    this.preferences = preferences;
    const activeCategories = new Set([...this.loading.keys(), ...Array.from(this.voices, voice => voice.category)]);
    for (const category of activeCategories) {
      if (!preferences[category].enabled) this.stop(category);
    }
    this.mix();
  }

  enqueueNarration(key: Narration) {
    if (!this.active || !this.outputAllowed || !this.scope || !this.preferences.NARRATOR.enabled || this.narration.length >= 12) return;
    this.narration.push(key);
    this.nextNarration();
  }

  private nextNarration() {
    if (this.narrating) return;
    while (this.narration.length) {
      const item = this.narration.shift();
      const key = typeof item === 'string' ? item : item?.resolve();
      if (!key) continue;
      const canStart = () => typeof item === 'string' || item?.canStart(key) === true;
      this.narrating = true;
      void this.start('NARRATOR', key, { canStart });
      return;
    }
  }

  categoryDisableRevision(category: Category) { return this.disableRevisions.get(category) ?? 0; }

  categoryEnabled(category: Category) { return this.preferences[category].enabled; }

  async play(category: Exclude<Category, 'NARRATOR'>, key: string, options: PlayOptions = {}) {
    return this.start(category, key, options);
  }

  private async start(category: Category, key: string, { loop = false, fadeMs = 0, crossfade = false, canStart = () => true, level = 1, onFinish }: PlayOptions = {}) {
    if (!this.active || !this.outputAllowed || !this.scope || !this.preferences[category].enabled) return false;
    const source = Object.hasOwn(this.catalog, key) ? this.catalog[key] : undefined;
    if (source === undefined) {
      this.lastError = `Missing audio: ${key}`;
      if (category === 'NARRATOR') this.finishNarration();
      return false;
    }
    this.loading.get(category)?.abort();
    const request = new AbortController();
    this.loading.set(category, request);
    let voice: Voice | undefined;
    const ended = () => {
      if (!voice || !this.voices.has(voice)) return;
      const wasCurrent = this.current.get(category) === voice;
      this.release(voice);
      if (category === 'NARRATOR' && wasCurrent) this.finishNarration();
      if (wasCurrent) onFinish?.();
    };

    try {
      const player = await this.adapter.load(source, {
        loop, playsInSilentMode: this.playsInSilentMode, signal: request.signal, ended,
        failed: () => {
          if (!voice || !this.voices.has(voice)) return;
          this.lastError = `Playback failed: ${key}`;
          ended();
        },
        interrupted: () => {
          if ((voice && this.voices.has(voice)) || this.loading.get(category) === request) {
            this.lastError = 'Audio session interrupted';
            this.stopAll();
          }
        },
      });
      if (request.signal.aborted || this.loading.get(category) !== request || !canStart()) {
        player.release();
        if (category === 'NARRATOR' && this.loading.get(category) === request && !request.signal.aborted)
          this.finishNarration();
        return false;
      }
      const previous = this.current.get(category);
      voice = { id: ++this.nextVoiceId, category, key, playback: 'Playing', player, level, gain: fadeMs > 0 ? 0 : 1 };
      this.voices.add(voice);
      // Keep the old track alive if the replacement cannot start.
      this.applyVolume(voice);
      player.play();
      this.trace?.('native-play-called');
      for (const old of this.voices) {
        if (old.category === category && old !== voice && old !== previous) this.release(old);
      }
      this.current.set(category, voice);
      if (category === 'NARRATOR') this.duck(0.3);
      if (previous) {
        if (crossfade && fadeMs > 0) this.fade(previous, 0, fadeMs, () => this.release(previous));
        else this.release(previous);
      }
      this.fade(voice, 1, fadeMs);
      return true;
    } catch {
      if (!request.signal.aborted) this.lastError = `Could not start audio: ${key}`;
      if (voice) this.release(voice);
      if (category === 'NARRATOR' && !request.signal.aborted) this.finishNarration();
      return false;
    } finally {
      if (this.loading.get(category) === request) this.loading.delete(category);
    }
  }

  pause(category: Exclude<Category, 'NARRATOR'>) {
    for (const voice of this.voices) {
      if (voice.category !== category) continue;
      if (this.current.get(category) === voice) {
        voice.player.pause();
        voice.playback = 'Paused';
      }
      else this.release(voice);
    }
  }

  resume(category: Exclude<Category, 'NARRATOR'>) {
    const voice = this.current.get(category);
    if (voice && this.active && this.outputAllowed && this.scope && this.preferences[category].enabled) {
      voice.player.play();
      voice.playback = 'Playing';
    }
  }

  stop(category: Category, fadeMs = 0) {
    const pending = this.loading.get(category);
    this.loading.delete(category);
    pending?.abort();
    if (category === 'NARRATOR') {
      this.narration = [];
      this.narrating = false;
    }
    this.current.delete(category);
    for (const voice of this.voices) {
      if (voice.category !== category) continue;
      if (fadeMs > 0 && category !== 'NARRATOR' && this.preferences[category].enabled) {
        this.fade(voice, 0, fadeMs, () => this.release(voice));
      } else {
        this.release(voice);
      }
    }
    if (category === 'NARRATOR') this.duck(1);
    this.mix();
  }

  stopAll() {
    for (const request of this.loading.values()) request.abort();
    this.loading.clear();
    this.narration = [];
    this.narrating = false;
    clearTimeout(this.duckTimer);
    this.duckGain = 1;
    for (const voice of this.voices) this.release(voice);
  }

  private finishNarration() {
    this.narrating = false;
    this.duck(1);
    this.nextNarration();
  }

  private applyVolume(voice: Voice) {
    const preference = this.preferences[voice.category];
    const gain = voice.category === 'MUSIC' || voice.category === 'AMBIENCE' ? this.duckGain
      : voice.category === 'SOUND_EFFECTS' && this.current.has('NARRATOR') ? 0.20 : 1;
    voice.player.volume(preference.enabled ? preference.volume * voice.level * voice.gain * gain : 0);
  }

  private duck(target: number) {
    clearTimeout(this.duckTimer);
    if (target < 1 || this.duckGain === 1) {
      this.duckGain = target;
      this.mix();
      return;
    }
    // Fixed steps keep recovery bounded even when the app's clock is suspended.
    let step = 0;
    const initial = this.duckGain;
    const restore = () => {
      this.duckGain = initial + (1 - initial) * (++step / 6);
      this.mix();
      if (step < 6) this.duckTimer = setTimeout(restore, 30);
    };
    this.mix();
    this.duckTimer = setTimeout(restore, 30);
  }

  private mix() {
    for (const voice of this.voices) this.applyVolume(voice);
  }

  private fade(voice: Voice, target: number, duration: number, done?: () => void) {
    clearTimeout(voice.timer);
    const start = this.now();
    const initial = voice.gain;
    const tick = () => {
      if (!this.voices.has(voice)) return;
      const progress = duration > 0 ? Math.min(1, (this.now() - start) / duration) : 1;
      voice.gain = initial + (target - initial) * progress;
      this.applyVolume(voice);
      if (progress < 1) voice.timer = setTimeout(tick, 30);
      else done?.();
    };
    tick();
  }

  private release(voice: Voice) {
    clearTimeout(voice.timer);
    this.voices.delete(voice);
    if (this.current.get(voice.category) === voice) this.current.delete(voice.category);
    voice.player.release();
    this.trace?.('native-release-called');
  }
}
