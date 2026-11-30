import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { AudioManager } from '../src/audio/manager.ts';
import { createPreferenceStore, defaults, preferenceStorage, validatePreferences } from '../src/audio/preferences.ts';

function fixture(adapter, now) {
  const players = [];
  const manager = new AudioManager(adapter ?? {
    async load(source, options) {
      const player = {
        source, options, playing: false, released: false, gain: null,
        play() { this.playing = true; },
        pause() { this.playing = false; },
        release() { this.playing = false; this.released = true; },
        volume(value) { this.gain = value; },
      };
      players.push(player);
      return player;
    },
  }, { a: 1, b: 2, c: 3 }, defaults(), now);
  manager.setScope('session-1/game-1');
  return { manager, players };
}

const flush = () => new Promise(resolve => setImmediate(resolve));

test('each category and vibrations have independent defaults', () => {
  assert.deepEqual(defaults(), {
    MUSIC: { enabled: true, volume: .4 }, AMBIENCE: { enabled: true, volume: .35 },
    SOUND_EFFECTS: { enabled: true, volume: .7 }, NARRATOR: { enabled: true, volume: 1 }, vibration: true,
  });
});

test('serialized preference writes survive reload and reset', async () => {
  let saved;
  const adapter = { getItem: async () => saved, setItem: async (_, value) => { saved = value; } };
  const store = preferenceStorage(adapter);
  const first = { ...defaults(), vibration: false };
  const next = { ...first, MUSIC: { volume: .12, enabled: false } };
  await Promise.all([store.save(first), store.save(next)]);
  assert.deepEqual(await preferenceStorage(adapter).load(), next);
  await store.save(defaults());
  assert.deepEqual(await store.load(), defaults());
});

test('malformed storage, unsupported versions and invalid controls fall back', async () => {
  for (const entry of ['?', '{"version":2}', '{"version":1,"preferences":[]}']) {
    assert.deepEqual(await preferenceStorage({ getItem: async () => entry }).load(), defaults());
  }
  const checked = validatePreferences({ MUSIC: { volume: 9, enabled: false }, NARRATOR: { volume: NaN } });
  assert.deepEqual(checked.MUSIC, { volume: .4, enabled: false });
  assert.deepEqual(checked.NARRATOR, defaults().NARRATOR);
});

test('multiple categories loop independently and update volume live', async () => {
  const { manager, players } = fixture();
  await manager.play('MUSIC', 'a', { loop: true });
  await manager.play('AMBIENCE', 'b', { loop: true });
  await manager.play('SOUND_EFFECTS', 'c');
  assert.deepEqual(players.map(p => [p.playing, p.gain, p.options.loop]), [[true,.4,true],[true,.35,true],[true,.7,false]]);
  manager.setPreferences({ ...defaults(), MUSIC: { enabled: true, volume: .2 } });
  assert.equal(players[0].gain, .2);
  manager.pause('MUSIC');
  assert.equal(players[0].playing, false);
  manager.resume('MUSIC');
  assert.equal(players[0].playing, true);
  manager.stopAll();
});

test('category disable stops only that category and rejects new playback', async () => {
  const { manager, players } = fixture();
  await manager.play('MUSIC', 'a');
  await manager.play('AMBIENCE', 'b');
  manager.setPreferences({ ...defaults(), MUSIC: { enabled: false, volume: .4 } });
  assert.equal(players[0].released, true);
  assert.equal(players[1].playing, true);
  assert.equal(await manager.play('MUSIC', 'a'), false);
  manager.stopAll();
});

test('narrows music and atmosphere by 70% during ordered non-overlapping narration', async () => {
  const { manager, players } = fixture();
  await manager.play('MUSIC', 'a');
  await manager.play('AMBIENCE', 'a');
  manager.enqueueNarration('b');
  manager.enqueueNarration('c');
  await flush();
  assert.equal(players.length, 3);
  assert.equal(players[0].gain, .4 * .3);
  assert.equal(players[1].gain, .35 * .3);
  manager.setPreferences({ ...defaults(), MUSIC: { enabled: true, volume: .5 } });
  assert.equal(players[0].gain, .5 * .3);
  players[2].options.ended();
  await flush();
  assert.equal(players[2].released, true);
  assert.equal(players[3].playing, true);
  players[3].options.ended();
  assert.equal(players[0].gain, .5 * .3);
  await delay(250);
  assert.equal(players[0].gain, .5);
  assert.equal(players[1].gain, .35);
  manager.stopAll();
});

for (const [name, scope] of [['gameId', 'session-1/game-2'], ['session', 'session-2/game-1'], ['departure', null]]) {
  test(`${name} clears active playback, loading and narrator queue`, async () => {
    let resolve;
    let released = 0;
    const { manager } = fixture({ load: () => new Promise(done => { resolve = done; }) });
    const old = manager.play('MUSIC', 'a');
    manager.setScope(scope);
    resolve({ release() { released++; }, play() { assert.fail('stale player started'); } });
    assert.equal(await old, false);
    assert.equal(released, 1);
    manager.stopAll();
  });
}

test('missing clip and decoder rejection skip safely to the next narration', async () => {
  let played = 0;
  const { manager } = fixture({ async load(source) {
    if (source === 2) throw new Error('bad file');
    return { play() { played++; }, release() {}, volume() {} };
  } });
  manager.enqueueNarration('missing');
  manager.enqueueNarration('b');
  manager.enqueueNarration('c');
  await flush();
  assert.equal(played, 1);
  manager.stopAll();
});

test('background and restart of foreground never replay existing queue', async () => {
  const { manager, players } = fixture();
  manager.enqueueNarration('a');
  manager.enqueueNarration('b');
  await flush();
  manager.setActive(false);
  assert.equal(players[0].released, true);
  assert.equal(await manager.play('MUSIC', 'a'), false);
  manager.setActive(true);
  await flush();
  assert.equal(players.length, 1);
});

test('crossfade holds two voices, discards older voices and clears fade timers', async () => {
  const { manager, players } = fixture(undefined, () => 0);
  await manager.play('MUSIC', 'a');
  await manager.play('MUSIC', 'b', { fadeMs: 1500, crossfade: true });
  assert.equal(players[0].released, false);
  assert.equal(players[1].gain, 0);
  await manager.play('MUSIC', 'c', { fadeMs: 1500, crossfade: true });
  assert.equal(players[0].released, true);
  manager.stopAll();
  assert.ok(players.every(p => p.released));
});

test('gate changes dispose current voices and clear queued narration', async () => {
  const { manager, players } = fixture();
  await manager.play('MUSIC', 'a', { loop: true });
  manager.enqueueNarration('b');
  manager.enqueueNarration('c');
  await flush();
  manager.setScope('another-session/another-game');
  players[1].options.ended();
  await flush();
  assert.equal(players.length, 2);
  assert.ok(players.every(player => player.released));
});

test('interruption clears the narrator queue and releases every active player', async () => {
  const { manager, players } = fixture();
  await manager.play('MUSIC', 'a');
  manager.enqueueNarration('b');
  manager.enqueueNarration('c');
  await flush();
  players[1].options.interrupted();
  await flush();
  assert.equal(players.length, 2);
  assert.ok(players.every(player => player.released));
});

test('crossfade reaches the target in 1.5 seconds on a controlled clock', async context => {
  context.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  const { manager, players } = fixture(undefined, () => Date.now());
  await manager.play('MUSIC', 'a');
  await manager.play('MUSIC', 'b', { fadeMs: 1500, crossfade: true });
  context.mock.timers.tick(750);
  assert.equal(players[0].gain, .2);
  assert.equal(players[1].gain, .2);
  context.mock.timers.tick(750);
  assert.equal(players[0].released, true);
  assert.equal(players[1].gain, .4);
  manager.stopAll();
});

test('switching the pilot silent-mode policy stops players and uses the new policy on the next load', async () => {
  const { manager, players } = fixture();
  await manager.play('MUSIC', 'a');
  assert.equal(players[0].options.playsInSilentMode, false);
  manager.setPlaysInSilentMode(true);
  assert.equal(players[0].released, true);
  assert.deepEqual(manager.diagnostics().players, []);
  await manager.play('MUSIC', 'a');
  assert.equal(players[1].options.playsInSilentMode, true);
  manager.setPlaysInSilentMode(false);
  await manager.play('SOUND_EFFECTS', 'b');
  assert.equal(players[1].released, true);
  assert.equal(players[2].options.playsInSilentMode, false);
  manager.stopAll();
});

test('pilot diagnostics report playback, queued narration and the last failure', async () => {
  const { manager } = fixture();
  await manager.play('MUSIC', 'a');
  manager.pause('MUSIC');
  manager.enqueueNarration('b');
  manager.enqueueNarration('c');
  await flush();
  assert.equal(manager.diagnostics().players[0].playback, 'Paused');
  assert.deepEqual(manager.diagnostics().narration, ['c']);
  await manager.play('SOUND_EFFECTS', 'missing');
  assert.match(manager.diagnostics().lastError, /Missing audio/);
  manager.stopAll();
});

test('reopening the pilot and recreating its manager reuse the central preferences', async () => {
  let data;
  let reads = 0;
  const storage = preferenceStorage({
    getItem: async () => { reads++; return data; },
    setItem: async (_, value) => { data = value; },
  });
  const central = createPreferenceStore(storage);
  await central.load();

  let last;
  const closePilot = central.subscribe(() => { last = central.getSnapshot(); });
  central.update(current => ({ ...current, MUSIC: { volume: .21, enabled: true }, vibration: false }));
  central.update(current => ({ ...current, AMBIENCE: { ...current.AMBIENCE, enabled: false } }));
  closePilot();

  const reopened = central.getSnapshot();
  assert.equal(last.preferences, reopened.preferences);
  const replacement = fixture();
  replacement.manager.setPreferences(reopened.preferences);
  replacement.manager.setActive(false);
  replacement.manager.setScope('different-room/different-game');
  replacement.manager.setActive(true);
  assert.equal(await replacement.manager.play('AMBIENCE', 'b'), false);
  await replacement.manager.play('MUSIC', 'a');
  assert.equal(replacement.players[0].gain, .21);
  replacement.manager.stopAll();
  await central.load();
  assert.equal(reads, 1);

  const restarted = createPreferenceStore(storage);
  await restarted.load();
  assert.deepEqual(restarted.getSnapshot().preferences, reopened.preferences);
});

test('hydration blocks speculative updates, shares the read and keeps saved fields', async () => {
  let supply;
  let writes = 0;
  const central = createPreferenceStore(preferenceStorage({
    getItem: () => new Promise(resolve => { supply = resolve; }),
    setItem: async () => { writes++; },
  }));
  const first = central.load();
  assert.equal(first, central.load());
  central.update(current => ({ ...current, vibration: true }));
  await flush();
  supply(JSON.stringify({ version: 1, preferences: { ...defaults(), vibration: false } }));
  await first;
  assert.equal(central.getSnapshot().preferences.vibration, false);
  assert.equal(writes, 0);
});

test('rapid slider and switch events merge with the latest snapshot and persist the latest values', async () => {
  let finishFirstWrite;
  let saved;
  let writes = 0;
  const storage = preferenceStorage({
    getItem: async () => saved,
    setItem: async (_, value) => {
      if (++writes === 1) await new Promise(resolve => { finishFirstWrite = resolve; });
      saved = value;
    },
  });
  const central = createPreferenceStore(storage);
  await central.load();
  const slider = volume => central.update(current => ({
    ...current, MUSIC: { ...current.MUSIC, volume },
  }));
  slider(.1);
  await flush();
  slider(.2);
  central.update(current => ({ ...current, MUSIC: { ...current.MUSIC, enabled: false }, vibration: false }));
  slider(.73);
  const read = storage.load();
  finishFirstWrite();
  const persisted = await read;
  assert.equal(writes, 2);
  assert.deepEqual(persisted.MUSIC, { enabled: false, volume: .73 });
  assert.equal(persisted.vibration, false);
  assert.deepEqual(persisted, central.getSnapshot().preferences);
});

test('a failed storage read never promotes defaults into an editable record', async () => {
  let readable = false;
  const central = createPreferenceStore(preferenceStorage({
    getItem: async () => {
      if (!readable) throw new Error('storage offline');
      return JSON.stringify({ version: 1, preferences: { ...defaults(), vibration: false } });
    },
    setItem: async () => assert.fail('preferences must not be overwritten'),
  }));
  await central.load();
  assert.equal(central.getSnapshot().storageError, true);
  central.update(defaults);
  assert.equal(central.getSnapshot().ready, false);
  readable = true;
  await central.load();
  assert.equal(central.getSnapshot().preferences.vibration, false);
  assert.equal(central.getSnapshot().storageError, false);
});

test('valid 0% and 100% category values survive recreation and missing storage keeps defaults', async () => {
  let saved = null;
  const storage = preferenceStorage({ getItem: async () => saved, setItem: async (_, data) => { saved = data; } });
  const first = createPreferenceStore(storage);
  await first.load();
  assert.deepEqual(first.getSnapshot().preferences, defaults());
  first.update(current => ({ ...current,
    MUSIC:{ enabled:true, volume:0 }, AMBIENCE:{ enabled:false, volume:1 },
    SOUND_EFFECTS:{ enabled:true, volume:1 }, NARRATOR:{ enabled:true, volume:0 },
  }));
  const restarted = createPreferenceStore(storage);
  await restarted.load();
  assert.deepEqual(restarted.getSnapshot().preferences, first.getSnapshot().preferences);
});

test('music and ambience track live volume changes while narrator ducking is active', async () => {
  const { manager, players } = fixture();
  await manager.play('MUSIC', 'a');
  await manager.play('AMBIENCE', 'b');
  manager.enqueueNarration('c');
  manager.enqueueNarration('a');
  await flush();
  manager.setPreferences({ ...defaults(), MUSIC:{enabled:true,volume:0}, AMBIENCE:{enabled:true,volume:1} });
  assert.equal(players[0].gain, 0);
  assert.equal(players[1].gain, .3);
  manager.setPreferences({ ...defaults(), MUSIC:{enabled:true,volume:1}, AMBIENCE:{enabled:true,volume:0},
    NARRATOR:{enabled:false,volume:1} });
  assert.equal(players[2].released, true);
  manager.setPreferences({ ...defaults(), MUSIC:{enabled:true,volume:1}, AMBIENCE:{enabled:true,volume:0} });
  await delay(250);
  assert.equal(players.length, 3);
  assert.equal(players[0].gain, 1);
  assert.equal(players[1].gain, 0);
  manager.stopAll();
});
