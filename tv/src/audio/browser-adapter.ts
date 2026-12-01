import type { AudioAdapter, AudioSource, Player } from '../shared-audio/manager.js';

type LoadOptions = Parameters<AudioAdapter['load']>[1];
type Runtime = {
  now(): number;
  schedule(callback: () => void, delay: number): ReturnType<typeof setTimeout>;
  cancel(timer: ReturnType<typeof setTimeout>): void;
  fetch: typeof fetch;
};

const runtime: Runtime = {
  now: () => performance.now(),
  schedule: (callback, delay) => setTimeout(callback, delay),
  cancel: timer => clearTimeout(timer),
  fetch: (...args) => fetch(...args),
};
const CACHE_BYTES = 64 * 1024 * 1024;
const CACHE_ENTRIES = 12;
const MAX_LEASE_MS = 5000;

export class BrowserAudioAdapter implements AudioAdapter {
  private readonly master: GainNode;
  private readonly fence: GainNode;
  private readonly fenceControl: WaveShaperNode;
  private readonly controlBuffer: AudioBuffer;
  private readonly controls = new Set<AudioBufferSourceNode>();
  private readonly players = new Set<{
    release(): void; gain: AudioParam; source: string; loop: boolean; playing(): boolean;
  }>();
  private readonly cache = new Map<string, { buffer: AudioBuffer; bytes: number }>();
  private cacheBytes = 0;
  private pending = 0;
  private grant?: { deadline: number; signal: AbortController };
  private expiry?: ReturnType<typeof setTimeout>;
  private unlocked = false;
  private disposed = false;
  private resumeAttempt?: AbortController;
  private readonly onVisibility = () => { if (document.hidden) this.lock(); };
  private readonly onState = () => { if (this.context.state !== 'running') this.lock(); };
  private readonly onPageHide = () => this.dispose();

  constructor(private readonly context: AudioContext, private readonly onStop: () => void,
    output: AudioNode = context.destination, private readonly io: Runtime = runtime) {
    this.master = context.createGain();
    this.fence = context.createGain();
    this.fence.gain.value = 0;
    this.fenceControl = context.createWaveShaper();
    // Overlapping renewal signals saturate at one, so they cannot boost the mix.
    this.fenceControl.curve = new Float32Array([0, 0, 1]);
    this.fenceControl.connect(this.fence.gain);
    this.controlBuffer = context.createBuffer(1, 128, context.sampleRate);
    this.controlBuffer.getChannelData(0).fill(1);
    this.master.connect(this.fence).connect(output);
    context.addEventListener('statechange', this.onState);
    globalThis.document?.addEventListener('visibilitychange', this.onVisibility);
    globalThis.window?.addEventListener('pagehide', this.onPageHide);
  }

  async unlock() {
    if (this.disposed || globalThis.document?.hidden) return false;
    this.lock();
    const attempt = new AbortController();
    this.resumeAttempt = attempt;
    const timeout = this.io.schedule(() => attempt.abort(), 2000);
    try {
      const cancelled = new Promise<false>(resolve =>
        attempt.signal.addEventListener('abort', () => resolve(false), { once: true }));
      const resumed = await Promise.race([this.context.resume().then(() => true), cancelled]);
      if (!resumed || attempt.signal.aborted) return false;
      this.unlocked = this.context.state === 'running' && !globalThis.document?.hidden;
      return this.unlocked;
    } catch {
      return false;
    } finally {
      this.io.cancel(timeout);
      if (this.resumeAttempt === attempt) this.resumeAttempt = undefined;
    }
  }

  arm(until: number) {
    if (this.disposed || !this.unlocked || this.context.state !== 'running' || globalThis.document?.hidden) return false;
    const audioNow = this.context.currentTime;
    const now = this.io.now();
    if (this.grant && !this.allowed()) this.revoke();
    const cutoff = Math.min(until, now + MAX_LEASE_MS) - this.safetyMargin();
    if (!Number.isFinite(cutoff) || cutoff <= now) {
      this.revoke();
      return false;
    }
    if (this.grant && cutoff < this.grant.deadline) this.revoke();
    // Install this grant's native stop time before connecting its control signal.
    // Renewal never cancels the preceding control signal's native cutoff.
    const control = this.context.createBufferSource();
    control.buffer = this.controlBuffer;
    control.loop = true;
    control.onended = () => this.releaseControl(control, false);
    control.start();
    control.stop(audioNow + (cutoff - now) / 1000);
    this.controls.add(control);
    control.connect(this.fenceControl);
    const grant = this.grant ?? { deadline: cutoff, signal: new AbortController() };
    grant.deadline = cutoff;
    this.grant = grant;
    if (this.expiry !== undefined) this.io.cancel(this.expiry);
    this.expiry = this.io.schedule(() => this.revoke(), cutoff - now);
    return true;
  }

  private safetyMargin() {
    const latency = (this.context.baseLatency || 0) + (this.context.outputLatency || 0);
    return Math.max(80, (latency + 256 / this.context.sampleRate) * 1000);
  }

  allowed() {
    return !this.disposed && this.unlocked && this.context.state === 'running'
      && !globalThis.document?.hidden && this.grant !== undefined && this.io.now() < this.grant.deadline;
  }

  setMaster(value: number) {
    if (Number.isFinite(value)) this.master.gain.value = Math.max(0, Math.min(1, value));
  }

  revoke() {
    const old = this.grant;
    this.grant = undefined;
    for (const control of this.controls) this.releaseControl(control, true);
    if (this.expiry !== undefined) this.io.cancel(this.expiry);
    this.expiry = undefined;
    old?.signal.abort();
    for (const player of this.players) player.release();
    if (old) this.onStop();
  }

  private releaseControl(control: AudioBufferSourceNode, stop: boolean) {
    if (!this.controls.delete(control)) return;
    control.onended = null;
    control.disconnect();
    if (stop) control.stop();
  }

  private lock() {
    this.resumeAttempt?.abort();
    this.unlocked = false;
    this.revoke();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.lock();
    this.cache.clear();
    this.cacheBytes = 0;
    this.master.disconnect();
    this.fence.disconnect();
    this.fenceControl.disconnect();
    this.context.removeEventListener('statechange', this.onState);
    globalThis.document?.removeEventListener('visibilitychange', this.onVisibility);
    globalThis.window?.removeEventListener('pagehide', this.onPageHide);
    if (this.context.state !== 'closed') void this.context.close().catch(() => {});
  }

  private async decoded(source: string, signal: AbortSignal) {
    const present = this.cache.get(source);
    if (present) {
      this.cache.delete(source);
      this.cache.set(source, present);
      return present.buffer;
    }
    this.pending++;
    try {
      const response = await this.io.fetch(source, { signal, credentials: 'omit', redirect: 'error' });
      if (!response.ok) throw new Error('Audio asset unavailable');
      const bytes = await response.arrayBuffer();
      signal.throwIfAborted();
      const buffer = await this.context.decodeAudioData(bytes);
      signal.throwIfAborted();
      const size = buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
      if (size <= CACHE_BYTES && !this.cache.has(source)) {
        while (this.cache.size >= CACHE_ENTRIES || this.cacheBytes + size > CACHE_BYTES) {
          const oldest = this.cache.keys().next().value!;
          this.cacheBytes -= this.cache.get(oldest)!.bytes;
          this.cache.delete(oldest);
        }
        this.cache.set(source, { buffer, bytes: size });
        this.cacheBytes += size;
      }
      return buffer;
    } finally {
      this.pending--;
    }
  }

  async load(source: AudioSource, options: LoadOptions): Promise<Player> {
    const grant = this.grant;
    if (!grant || !this.allowed() || typeof source !== 'string'
      || !/^\/tv\/audio\/(soundtrack|effects|narration)\/[a-z0-9_-]+\.m4a$/.test(source)) {
      throw new Error('Audio is out of scope');
    }
    const signal = AbortSignal.any([options.signal, grant.signal.signal]);
    signal.throwIfAborted();
    const buffer = await this.decoded(source, signal);
    signal.throwIfAborted();
    const allowed = () => !signal.aborted && this.grant === grant && this.allowed();
    if (!allowed()) throw new Error('Audio permission expired');

    const volume = this.context.createGain();
    // A voice stays muted until the manager applies its category and scene levels.
    volume.gain.value = 0;
    volume.connect(this.master);
    let node: AudioBufferSourceNode | undefined;
    let offset = 0;
    let started = 0;
    let released = false;
    const stop = () => {
      const current = node;
      node = undefined;
      if (!current) return;
      current.onended = null;
      current.stop();
      current.disconnect();
    };
    const entry = {
      gain: volume.gain, source, loop: options.loop, playing: () => node !== undefined,
      release: () => {
        if (released) return;
        released = true;
        this.players.delete(entry);
        signal.removeEventListener('abort', entry.release);
        stop();
        volume.disconnect();
      },
    };
    this.players.add(entry);
    signal.addEventListener('abort', entry.release, { once: true });
    return {
      play: () => {
        if (released || !allowed()) throw new Error('Audio permission expired');
        if (node) return;
        const next = this.context.createBufferSource();
        next.buffer = buffer;
        next.loop = options.loop;
        node = next;
        next.onended = () => {
          if (node !== next) return;
          node = undefined;
          next.disconnect();
          options.ended();
        };
        next.connect(volume);
        started = this.context.currentTime;
        try {
          next.start(0, offset);
        } catch (error) {
          node = undefined;
          next.onended = null;
          next.disconnect();
          throw error;
        }
      },
      pause: () => {
        if (!node) return;
        const elapsed = this.context.currentTime - started + offset;
        offset = options.loop ? elapsed % buffer.duration : Math.min(elapsed, buffer.duration);
        stop();
      },
      volume: value => { volume.gain.value = value; },
      release: entry.release,
      status: () => node ? 'Playing' : 'Paused',
    };
  }

  diagnostics() {
    return {
      permitted: this.allowed(), context: this.context.state, master: this.master.gain.value, cacheEntries: this.cache.size,
      decodedBytes: this.cacheBytes, pending: this.pending, controlSources: this.controls.size,
      players: [...this.players].map(player => ({
        source: player.source, loop: player.loop, playing: player.playing(), gain: player.gain.value,
      })),
    };
  }
}
