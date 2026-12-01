import assert from 'node:assert/strict';
import test from 'node:test';
import { AudioManager } from '../src/audio/manager.ts';
import { defaults, publicPreferences } from '../src/audio/preferences.ts';
import { createScenePlayback, createSceneTimeline, sceneTracks } from '../src/audio/scenes.ts';

const scene = (phase, options = {}) => ({ phase, round: 1, votingDeadline: null, winner: null, ...options });
const keys = result => Object.values(result).map(track => track?.key ?? null);

test('map public phases to music, atmosphere and silence', () => {
  const expected = {
    WAITING: ['lobby', 'bar', null], ROLE_REVEAL: ['reveal', null, null],
    NIGHT: ['night', 'rain', null], DAY_RESULTS: [null, 'birds', null],
    DISCUSSION: ['lobby', 'city', null], VOTING: ['voting', null, null],
    VOTE_RESULTS: [null, null, null], GAME_OVER: ['home', null, null],
  };
  for (const [phase, mapping] of Object.entries(expected)) assert.deepEqual(keys(sceneTracks(scene(phase), 0, true)), mapping);
  assert.equal(sceneTracks(scene('DAY_RESULTS'), 0, false).AMBIENCE, null);
});

test('clock follows the last ten seconds of the server deadline and stops at zero or early phase change', () => {
  const vote = scene('VOTING', { votingDeadline: new Date(30_000).toISOString() });
  assert.equal(sceneTracks(vote, 19_999, false).SOUND_EFFECTS, null);
  assert.equal(sceneTracks(vote, 20_000, false).SOUND_EFFECTS.key, 'clock');
  assert.equal(sceneTracks(vote, 29_999, false).SOUND_EFFECTS.key, 'clock');
  assert.equal(sceneTracks(vote, 30_000, false).SOUND_EFFECTS, null);
  assert.equal(sceneTracks({ ...vote, phase: 'VOTE_RESULTS' }, 21_000, false).SOUND_EFFECTS, null);
});

test('all six public winners map to the approved one-shot followed by the quiet home theme', () => {
  const expected = { MAFIA: 'win-mafia', TOWN: 'win-town', SERIAL_KILLER: 'win-serial',
    JESTER: 'win-jester', EXECUTIONER: 'win-executioner', DRAW: 'draw' };
  for (const [winner, key] of Object.entries(expected)) {
    const timeline = createSceneTimeline();
    timeline.observe('game', scene('VOTE_RESULTS'));
    timeline.observe('game', scene('GAME_OVER', { winner }));
    assert.deepEqual(timeline.tracks(0).MUSIC, { key, level: .74, loop: false });
    timeline.finishFinale();
    timeline.observe('game', scene('GAME_OVER', { winner }));
    assert.equal(timeline.tracks(0).MUSIC.key, 'home');
  }
});

test('reconnect and handoff establish a new baseline and skip old cues', () => {
  const timeline = createSceneTimeline();
  timeline.observe('first', scene('NIGHT'));
  timeline.observe('first', scene('DAY_RESULTS'));
  assert.equal(timeline.tracks(0).AMBIENCE.key, 'birds');
  for (const phase of ['DAY_RESULTS', 'GAME_OVER']) {
    timeline.reset();
    timeline.observe('first', scene(phase, { winner: 'MAFIA' }));
    assert.equal(timeline.tracks(0).AMBIENCE, null);
    assert.equal(timeline.tracks(0).MUSIC?.key, phase === 'GAME_OVER' ? 'home' : undefined);
  }
  timeline.observe('lobby-rematch', scene('WAITING'));
  assert.equal(timeline.tracks(0).MUSIC.key, 'lobby');
  timeline.observe('next-game', scene('ROLE_REVEAL'));
  assert.equal(timeline.tracks(0).MUSIC.key, 'reveal');
});

function playback({ available = true } = {}) {
  const calls = [];
  let allowed = true;
  let now = 0;
  const manager = {
    categoryEnabled: () => true,
    categoryDisableRevision: () => 0,
    async play(channel, key, options) {
      calls.push({ type: 'play', channel, key, options });
      return available;
    },
    stop(channel, fadeMs) { calls.push({ type: 'stop', channel, fadeMs }); },
    stopAll() { calls.push({ type: 'stopAll' }); },
  };
  return { calls, setAllowed(value) { allowed = value; }, setNow(value) { now = value; },
    player: createScenePlayback(manager, () => allowed, () => now) };
}

test('night runoffs and repeated snapshots do not restart tracks, and morning fades music', () => {
  const { player, calls } = playback();
  for (let runoff = 1; runoff < 4; runoff++) player.observe('game', scene('NIGHT', { runoff }));
  assert.deepEqual(calls.map(call => call.key), ['night', 'rain']);
  player.observe('game', scene('DAY_RESULTS'));
  assert.deepEqual(calls[2], { type: 'stop', channel: 'MUSIC', fadeMs: 1500 });
  assert.equal(calls[3].key, 'birds');
});

test('clock launch and cancellation use the latest scene even during async loading', () => {
  const { player, calls, setNow } = playback();
  setNow(20_000);
  player.observe('game', scene('VOTING', { votingDeadline: new Date(30_000).toISOString() }));
  assert.equal(calls[1].options.canStart(), true);
  player.observe('game', scene('VOTE_RESULTS'));
  assert.equal(calls[1].options.canStart(), false);
  assert.deepEqual(calls.at(-1), { type: 'stop', channel: 'SOUND_EFFECTS', fadeMs: 0 });
});

test('loss of lease and leaving the room invalidate a pending native start and stop the public bus', () => {
  const { player, calls, setAllowed } = playback();
  player.observe('room-1', scene('NIGHT'));
  const pending = calls[0];
  setAllowed(false);
  player.reset();
  assert.equal(pending.options.canStart(), false);
  assert.equal(calls.at(-1).type, 'stopAll');
  setAllowed(true);
  player.observe('room-2', scene('WAITING'));
  assert.equal(calls.findLast(call => call.channel === 'MUSIC').key, 'lobby');
});

test('missing finale safely falls back to the main theme without retrying the missing track', async () => {
  const { player, calls } = playback({ available: false });
  player.observe('game', scene('VOTE_RESULTS'));
  player.observe('game', scene('GAME_OVER', { winner: 'TOWN' }));
  await new Promise(resolve => setImmediate(resolve));
  player.reconcile();
  assert.deepEqual(calls.filter(call => call.type === 'play').map(call => call.key), ['win-town', 'home']);
});

test('prepared Freesound assets are bundled under their scene keys', async () => {
  const { readFile } = await import('node:fs/promises');
  const catalog = await readFile(new URL('../src/audio/soundtrack.ts', import.meta.url), 'utf8');
  for (const key of ['rain', 'birds', 'city', 'clock']) {
    assert.ok(catalog.includes(`'${key}': require('../../assets/audio/soundtrack/${key}.m4a')`));
    const file = await readFile(new URL(`../assets/audio/soundtrack/${key}.m4a`, import.meta.url));
    assert.equal(file.toString('ascii', 4, 8), 'ftyp');
  }
});

function realPlayback({ deferredKey } = {}) {
  const players = [];
  const manager = new AudioManager({
    load(key, options) {
      const player = {
        key, signal: options.signal, count: 0, released: false,
        play() { this.count++; }, release() { this.released = true; }, volume() {},
      };
      players.push(player);
      if (key === deferredKey) return new Promise(resolve => { player.finish = () => resolve(player); });
      return Promise.resolve(player);
    },
  }, Object.fromEntries(['night','rain','birds','city','lobby','win-town','home','voice'].map(key => [key,key])), defaults());
  manager.setScope('game');
  const player = createScenePlayback(manager, () => true, () => 0);
  return { players, manager, player };
}

const flushed = () => new Promise(resolve => setImmediate(resolve));
const enabled = (manager, category, value) => manager.setPreferences({
  ...defaults(), [category]: { ...defaults()[category], enabled:value },
});

for (const [category, key, other] of [['MUSIC','night','rain'], ['AMBIENCE','rain','night']]) {
  test(`rapid toggles restart only ${category} without duplicating its loop during speech`, async () => {
    const { players, manager, player } = realPlayback();
    player.observe('game', scene('NIGHT'));
    manager.enqueueNarration('voice');
    await flushed();
    for (let i = 0; i < 3; i++) {
      enabled(manager, category, false);
      enabled(manager, category, true);
    }
    player.reconcile();
    player.reconcile();
    await flushed();
    assert.equal(players.filter(voice => voice.key === key && voice.count === 1).length, 2);
    assert.equal(players.filter(voice => voice.key === key && !voice.released).length, 1);
    assert.equal(players.filter(voice => voice.key === other && !voice.released).length, 1);
    assert.equal(players.filter(voice => voice.key === 'voice' && !voice.released).length, 1);
    manager.stopAll();
  });

  test(`rapid ${category} toggles invalidate initial loads and stale restores on phase change`, async () => {
    const { players, manager, player } = realPlayback({ deferredKey:key });
    player.observe('game', scene('NIGHT'));
    const initial = players.find(voice => voice.key === key);
    enabled(manager, category, false);
    enabled(manager, category, true);
    player.reconcile();
    const pending = players.findLast(voice => voice.key === key);
    assert.notEqual(pending, initial);
    player.observe('game', scene('DAY_RESULTS'));
    initial.finish();
    pending.finish();
    await flushed();
    assert.ok(initial.signal.aborted && initial.released && pending.released);
    assert.equal(initial.count + pending.count, 0);
    assert.equal(players.find(voice => voice.key === 'birds').count, 1);
    manager.stopAll();
  });
}

test('immediate re-enable never replays the morning or finale one-shot', async () => {
  const { players, manager, player } = realPlayback();
  player.observe('game', scene('NIGHT'));
  player.observe('game', scene('DAY_RESULTS'));
  await flushed();
  enabled(manager, 'AMBIENCE', false);
  enabled(manager, 'AMBIENCE', true);
  player.reconcile();
  player.observe('game', scene('GAME_OVER', { winner:'TOWN' }));
  await flushed();
  enabled(manager, 'MUSIC', false);
  enabled(manager, 'MUSIC', true);
  player.reconcile();
  await flushed();
  assert.deepEqual(players.filter(voice => ['birds','win-town','home'].includes(voice.key)).map(voice => voice.key),
    ['birds','win-town','home']);
  manager.stopAll();
});

test('discussion uses quiet music and city loops at approved relative levels', () => {
  const discussion = sceneTracks(scene('DISCUSSION'), 0, true);
  assert.deepEqual(discussion.MUSIC, { key: 'lobby', level: .35, loop: true });
  assert.deepEqual(discussion.AMBIENCE, { key: 'city', level: .25, loop: true });
  const voting = sceneTracks(scene('VOTING'), 0, true);
  assert.equal(voting.MUSIC.key, 'voting');
  assert.equal(voting.AMBIENCE, null);
});

test('Cinema mix scales public fallback without mutating or enabling local categories', () => {
  const local = defaults();
  local.AMBIENCE.enabled = false;
  const mixed = publicPreferences(local, { master: 50, music: 50, ambience: 25, effects: 0, narrator: 100 });
  assert.equal(mixed.MUSIC.volume, .1);
  assert.equal(mixed.AMBIENCE.enabled, false);
  assert.equal(mixed.SOUND_EFFECTS.volume, 0);
  assert.equal(mixed.NARRATOR.volume, .5);
  assert.equal(local.MUSIC.volume, .4);
  assert.equal(publicPreferences(local), local);
});
