import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BrowserAudioAdapter } from '../dist/audio/browser-adapter.js';

class Graph extends EventTarget {
  state = 'suspended';
  currentTime = 0;
  sampleRate = 48000;
  baseLatency = 0;
  outputLatency = 0;
  destination = {};
  gains = [];
  sources = [];
  controls = [];
  controlInput = {};
  resumes = true;

  async resume() {
    if (!this.resumes) throw new Error('autoplay denied');
    this.change('running');
  }
  async close() { this.change('closed'); }
  change(state) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
  createGain() {
    const node = { gain: { value: 1 }, connect: destination => destination, disconnect() {} };
    this.gains.push(node);
    return node;
  }
  createBuffer() { return { getChannelData: () => new Float32Array(128) }; }
  createWaveShaper() { return { connect() {}, disconnect() {}, ...this.controlInput }; }
  createBufferSource() {
    const node = {
      onended: null, loop: false, started: 0, stopped: 0, disconnected: 0,
      connect: destination => {
        if (destination.curve) {
          assert.ok(node.cutoff !== undefined, 'Gate connected before its cutoff was installed');
          this.controls.push(node);
          this.sources.splice(this.sources.indexOf(node), 1);
        }
      },
      start() { this.started++; },
      stop(at) { this.stopped++; this.cutoff = at; },
      disconnect() { this.disconnected++; },
    };
    this.sources.push(node);
    return node;
  }
  async decodeAudioData() { return { length: 48000, numberOfChannels: 2, duration: 1 }; }
}

function fixture() {
  const context = new Graph();
  const events = new Map();
  let now = 0;
  let stops = 0;
  let reads = 0;
  const adapter = new BrowserAudioAdapter(context, () => { stops++; }, context.destination, {
    now: () => now,
    schedule: (callback, delay) => {
      const id = Symbol();
      events.set(id, { callback, at: now + delay });
      return id;
    },
    cancel: id => events.delete(id),
    fetch: async (_, options) => {
      assert.equal(options.credentials, 'omit');
      reads++;
      return new Response(new ArrayBuffer(8));
    },
  });
  return {
    context, adapter, fence: {
      at: time => Number(context.gains[1].gain.value === 1
        || context.controls.some(node => !node.disconnected && time < node.cutoff)),
    }, events,
    advance(ms, run = true) {
      now += ms;
      context.currentTime = now / 1000;
      if (run) for (const [id, event] of events) {
        if (event.at > now) continue;
        events.delete(id);
        event.callback();
      }
    },
    get stops() { return stops; }, get reads() { return reads; },
  };
}

const asset = '/tv/audio/soundtrack/lobby.m4a';
const options = (extra = {}) => ({
  loop: true, playsInSilentMode: false, signal: new AbortController().signal,
  ended() {}, failed() {}, interrupted() {}, ...extra,
});

test('gesture/resume is required before any local permission or asset load', async () => {
  const f = fixture();
  assert.equal(f.fence.at(0), 0);
  assert.equal(f.adapter.arm(5000), false);
  await assert.rejects(f.adapter.load(asset, options()));
  f.context.resumes = false;
  assert.equal(await f.adapter.unlock(), false);
  assert.equal(f.adapter.arm(5000), false);
  assert.equal(f.reads, 0);
  assert.equal(f.events.size, 0);
  f.context.resumes = true;
  assert.equal(await f.adapter.unlock(), true);
  assert.equal(f.adapter.arm(5000), true);
  await assert.rejects(f.adapter.load('https://example.net/private.mp3', options()));
  f.adapter.dispose();
});

test('output silence is scheduled on the audio clock before wall deadline even when JS stalls', async () => {
  const f = fixture();
  await f.adapter.unlock();
  assert.ok(f.adapter.arm(10000)); // A grant is capped to five seconds.
  const player = await f.adapter.load(asset, options());
  player.volume(.6);
  player.play();
  assert.equal(f.fence.at(0), 1);
  assert.equal(f.fence.at(4.919), 1);
  assert.equal(f.fence.at(4.92), 0);
  f.advance(5000, false);
  assert.equal(f.adapter.allowed(), false);
  assert.equal(f.fence.at(f.context.currentTime), 0);
  assert.equal(f.stops, 0);
  f.advance(1);
  assert.equal(f.stops, 1);
  assert.equal(f.context.sources[0].stopped, 1);
  assert.equal(f.context.sources[0].onended, null);
  assert.equal(f.events.size, 0);
});

test('renewal preserves current players, suspension revokes and automatic resume stays silent', async () => {
  const f = fixture();
  await f.adapter.unlock();
  f.adapter.arm(5000);
  const player = await f.adapter.load(asset, options());
  player.play();
  f.advance(2500);
  assert.ok(f.adapter.arm(7500));
  assert.equal(f.fence.at(5), 1);
  f.advance(2500);
  assert.equal(f.adapter.allowed(), true);
  assert.equal(f.context.sources.length, 1);
  f.context.change('suspended');
  assert.equal(f.fence.at(f.context.currentTime), 0);
  assert.equal(f.context.sources[0].stopped, 1);
  f.context.change('running');
  assert.equal(f.adapter.arm(8000), false);
  assert.equal(f.adapter.allowed(), false);
  f.adapter.dispose();
  assert.equal(f.context.state, 'closed');
});

test('late decoder completion cannot allocate a player or populate cache after revoke', async () => {
  const f = fixture();
  const { promise, resolve } = Promise.withResolvers();
  f.context.decodeAudioData = () => promise;
  await f.adapter.unlock();
  f.adapter.arm(5000);
  const pending = f.adapter.load(asset, options());
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.adapter.diagnostics().pending, 1);
  f.adapter.revoke();
  await f.adapter.unlock();
  f.adapter.arm(5000);
  resolve({ length: 48000, numberOfChannels: 2, duration: 1 });
  await assert.rejects(pending, { name: 'AbortError' });
  assert.deepEqual(f.adapter.diagnostics().players.map(player => player.gain), []);
  assert.equal(f.adapter.diagnostics().cacheEntries, 0);
  assert.equal(f.adapter.diagnostics().pending, 0);
  f.adapter.dispose();
});

test('gain, source loops, pause/resume and release apply independently', async () => {
  const f = fixture();
  await f.adapter.unlock();
  f.adapter.arm(5000);
  const music = await f.adapter.load(asset, options());
  const effect = await f.adapter.load('/tv/audio/effects/start.m4a', options({ loop: false }));
  music.volume(.4);
  effect.volume(.2);
  f.adapter.setMaster(.75);
  music.play();
  effect.play();
  assert.deepEqual(f.adapter.diagnostics().players.map(player => player.gain), [.4, .2]);
  assert.equal(f.adapter.diagnostics().master, .75);
  assert.deepEqual(f.context.sources.map(source => source.loop), [true, false]);
  music.pause();
  music.play();
  effect.release();
  effect.release();
  assert.equal(f.context.sources[1].stopped, 1);
  assert.equal(f.context.sources.length, 3);
  f.adapter.dispose();
  assert.equal(f.adapter.diagnostics().cacheEntries, 0);
});

test('decode cache is lazy, LRU and bounded in count and size', async () => {
  const f = fixture();
  await f.adapter.unlock();
  f.adapter.arm(5000);
  assert.equal(f.adapter.diagnostics().cacheEntries, 0);
  for (let i = 0; i < 13; i++) (await f.adapter.load(`/tv/audio/effects/test-${i}.m4a`, options())).release();
  assert.equal(f.adapter.diagnostics().cacheEntries, 12);
  (await f.adapter.load('/tv/audio/effects/test-12.m4a', options())).release();
  assert.equal(f.reads, 13);
  (await f.adapter.load('/tv/audio/effects/test-0.m4a', options())).release();
  assert.equal(f.reads, 14);
  f.context.decodeAudioData = async () => ({ length: 10_000_000, numberOfChannels: 2, duration: 200 });
  (await f.adapter.load(asset, options())).release();
  assert.ok(f.adapter.diagnostics().decodedBytes <= 64 * 1024 * 1024);
  assert.equal(f.adapter.diagnostics().cacheEntries, 12);
  f.adapter.dispose();
});

test('an unresolved resume is cancelled on disposal and cannot later reopen the fence', async () => {
  const f = fixture();
  const { promise, resolve } = Promise.withResolvers();
  f.context.resume = () => promise;
  const unlocking = f.adapter.unlock();
  assert.equal(f.events.size, 1);
  f.adapter.dispose();
  assert.equal(await unlocking, false);
  assert.equal(f.events.size, 0);
  resolve();
  assert.equal(f.fence.at(0), 0);
  assert.equal(f.adapter.arm(5000), false);
});

test('a shortened permission never leaves a control source armed for the old, longer window', async () => {
  const f = fixture();
  await f.adapter.unlock();
  f.adapter.arm(5000);
  const player = await f.adapter.load(asset, options());
  player.play();
  f.advance(1000);
  assert.equal(f.adapter.arm(3000), true);
  assert.equal(f.stops, 1);
  assert.equal(f.context.sources[0].stopped, 1);
  assert.equal(f.fence.at(2.919), 1);
  assert.equal(f.fence.at(2.92), 0);
  f.adapter.dispose();
  assert.equal(f.adapter.diagnostics().controlSources, 0);
});
