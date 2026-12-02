import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import test from 'node:test';

import { allowsLocalFeedback, createEffectTimeline, createPublicEffectQueue, effectAssets, hapticFor, phaseEffects } from '../src/audio/effects.ts';
import { AudioManager } from '../src/audio/manager.ts';
import { createPreferenceStore, defaults, preferenceStorage } from '../src/audio/preferences.ts';
import { sceneTracks } from '../src/audio/scenes.ts';

const scene = (phase, fields = {}) => ({ phase, round: 1, votingDeadline: null, winner: null, ...fields });
const flush = () => new Promise(resolve => setImmediate(resolve));

test('public outcomes, reveal, phase changes and rematch map to neutral catalog cues', () => {
  assert.deepEqual(phaseEffects(scene('ROLE_REVEAL')), ['start', 'deal']);
  assert.deepEqual(phaseEffects(scene('DAY_RESULTS', { eliminated: 1, revived: 1 })), ['dawn', 'morning', 'eliminated', 'revived']);
  assert.deepEqual(phaseEffects(scene('DAY_RESULTS')), ['dawn', 'morning', 'noElimination']);
  assert.deepEqual(phaseEffects(scene('VOTE_RESULTS', { voteOutcome: 'TIE' })), ['voteEnded', 'tie']);
  assert.deepEqual(phaseEffects(scene('WAITING')), ['rematch']);
  assert.equal(hapticFor.gameOver, 'finish');
});

test('all nineteen roles have identical local night privacy, including generic actions', () => {
  const roles = ('MAFIOSO SILENCER CLEANER FRAMER INFORMANT HYPNOTIST CIVILIAN DOCTOR DETECTIVE JOURNALIST '
    + 'JAILOR SHERIFF PRIEST BODYGUARD MAYOR JESTER SERIAL_KILLER EXECUTIONER MIMIC').split(' ');
  assert.equal(roles.length, 19);
  for (const role of roles) {
    for (const event of Object.keys(effectAssets)) {
      assert.equal(allowsLocalFeedback('/game', 'NIGHT', event), false, `${role}: ${event}`);
      assert.equal(allowsLocalFeedback('/settings', 'NIGHT', event), false, `${role}: ${event}`);
    }
    assert.equal(allowsLocalFeedback('/game', 'ROLE_REVEAL', 'reveal'), true);
  }
  assert.equal(allowsLocalFeedback('/game', undefined, 'click'), false);
  assert.equal(allowsLocalFeedback('/game', 'VOTING', 'selectPlayer'), true);
});

test('refresh, runoff and reconnect establish the proper event baseline', () => {
  const timeline = createEffectTimeline();
  assert.deepEqual(timeline.observe('game', scene('ROLE_REVEAL'), []), []);
  assert.deepEqual(timeline.observe('game', scene('NIGHT'), []), ['night']);
  assert.deepEqual(timeline.observe('game', scene('NIGHT', { runoff: 2 }), []), []);
  assert.deepEqual(timeline.observe('game', scene('DAY_RESULTS', { eliminated: 1 }), []), ['dawn', 'morning', 'eliminated']);
  assert.deepEqual(timeline.observe('game', scene('DAY_RESULTS', { eliminated: 1 }), []), []);
  timeline.reset();
  assert.deepEqual(timeline.observe('game', scene('DAY_RESULTS', { eliminated: 1 }), []), []);
  assert.deepEqual(timeline.observe('next', scene('WAITING'), ['a']), []);
  assert.deepEqual(timeline.observe('next', scene('WAITING'), ['a', 'b']), ['playerJoined']);
  assert.deepEqual(timeline.observe('next', scene('WAITING'), ['a']), ['playerLeft']);
});

test('fresh continuation can announce rematch and start, cold handoff skips the old events', () => {
  const timeline = createEffectTimeline();
  assert.deepEqual(timeline.observe('rematch', scene('WAITING'), [], true), ['rematch']);
  timeline.reset();
  assert.deepEqual(timeline.observe('new-game', scene('ROLE_REVEAL'), [], true), ['start', 'deal']);
  timeline.reset();
  assert.deepEqual(timeline.observe('new-game', scene('ROLE_REVEAL'), []), []);
});

test('voting pulses fire once per final second and stop on early finish or reconnect', () => {
  const timeline = createEffectTimeline();
  timeline.observe('game', scene('DISCUSSION'), []);
  timeline.observe('game', scene('VOTING', { votingDeadline: new Date(10_000).toISOString() }), []);
  assert.equal(timeline.tick(6999).votingPulse, false);
  for (const now of [7000, 8000, 9000]) {
    assert.equal(timeline.tick(now).votingPulse, true);
    assert.equal(timeline.tick(now + 10).votingPulse, false);
  }
  assert.equal(timeline.tick(8050).votingPulse, false);
  timeline.observe('game', scene('VOTE_RESULTS'), []);
  assert.equal(timeline.tick(9500).votingPulse, false);
  timeline.reset();
  timeline.observe('game', scene('VOTING', { votingDeadline: new Date(10_000).toISOString() }), []);
  assert.equal(timeline.tick(9500).votingPulse, false);
});

test('the lease-bound effects queue serializes cues, skips missing assets, and cancels stale starts', async () => {
  let allowed = true;
  const attempts = [];
  let stops = 0;
  const queue = createPublicEffectQueue({
    async play(_, key, options) { attempts.push({ key, options }); return key !== 'town-bell'; },
    stop() { stops++; },
  }, () => allowed);
  queue.enqueue(['dawn', 'eliminated', 'revived']);
  await flush();
  assert.deepEqual(attempts.map(item => item.key), ['town-bell', 'elimination']);
  attempts[1].options.onFinish();
  assert.equal(attempts.at(-1).key, 'rise');
  allowed = false;
  queue.reset();
  assert.equal(attempts.at(-1).options.canStart(), false);
  attempts.at(-1).options.onFinish();
  assert.equal(stops, 1);
  assert.equal(attempts.length, 3);
});

test('disabling effects leaves music and atmosphere playing and vibration setting intact', async () => {
  const played = [];
  const preferences = defaults();
  preferences.SOUND_EFFECTS.enabled = false;
  const manager = new AudioManager({
    async load(key) { return { play() { played.push(key); }, pause() {}, release() {}, volume() {} }; },
  }, { click: 1, night: 2, rain: 3 }, preferences);
  manager.setScope('game');
  assert.equal(await manager.play('SOUND_EFFECTS', 'click'), false);
  await manager.play('MUSIC', 'night');
  await manager.play('AMBIENCE', 'rain');
  assert.deepEqual(played, [2, 3]);
  assert.equal(preferences.vibration, true);
  assert.equal(sceneTracks(scene('NIGHT'), 0, false).AMBIENCE.key, 'rain');
  manager.stopAll();
});

test('the effect assets use local AAC containers and stay within the budget', async () => {
  const catalog = await readFile(new URL('../src/audio/effectCatalog.ts', import.meta.url), 'utf8');
  let total = 0;
  for (const asset of new Set(Object.values(effectAssets))) {
    assert.ok(catalog.includes(`'${asset}': require(`));
    const url = new URL(`../assets/audio/effects/${asset}.m4a`, import.meta.url);
    const file = await readFile(url);
    assert.equal(file.toString('ascii', 4, 8), 'ftyp');
    total += (await stat(url)).size;
  }
  assert.ok(total < 3_000_000);
});

test('hydration and read failures block local SFX without replay, then vibration and night privacy apply independently', async () => {
  const source = await readFile(new URL('../src/audio/useFeedback.ts', import.meta.url), 'utf8');
  const { default: ts } = await import('typescript');
  const script = ts.transpileModule(source.replace(/^import .*\n/gm, '').replace('export function', 'function'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const pulses = [];
  const audio = [];
  const levels = { Soft: 'soft', Light: 'light', Medium: 'medium', Heavy: 'heavy' };
  let phase = 'VOTING';
  const useFeedback = new Function(
    'Haptics', 'usePathname', 'useEffect', 'useLayoutEffect', 'useRef', 'AppState', 'Platform',
    'allowsLocalFeedback', 'createEffectTimeline', 'effectAssets', 'hapticFor', 'useRoom',
    script + '\nreturn useFeedback;',
  )(
    { ImpactFeedbackStyle: levels, AndroidHaptics: {}, impactAsync: async level => { pulses.push(level); } },
    () => '/game', () => {}, effect => effect(), value => ({ current: value }),
    { currentState: 'active' }, { OS: 'ios' }, allowsLocalFeedback, createEffectTimeline,
    effectAssets, hapticFor, () => ({ game: { phase } }),
  );
  const manager = { play: async (_, key) => { audio.push(key); return true; }, stop() {} };
  let readable = false;
  const preferences = createPreferenceStore(preferenceStorage({
    getItem: async () => {
      if (!readable) throw new Error('read failure');
      return null;
    },
    setItem: async () => assert.fail('reading must not write'),
  }));
  const click = () => useFeedback(manager, false, null, preferences.getSnapshot().ready).feedback('selectPlayer');
  click();
  await preferences.load();
  assert.equal(preferences.getSnapshot().storageError, true);
  click();
  assert.deepEqual(audio, []);
  readable = true;
  await preferences.load();
  assert.deepEqual(preferences.getSnapshot().preferences, defaults());
  assert.deepEqual(audio, []);
  click();
  assert.deepEqual(audio, ['click']);
  assert.deepEqual(pulses, []);
  useFeedback(manager, true, null, true).feedback('selectPlayer');
  assert.deepEqual(pulses, ['light']);
  phase = 'NIGHT';
  useFeedback(manager, true, null, true).feedback('selectPlayer');
  assert.deepEqual(audio, ['click', 'click']);
  assert.deepEqual(pulses, ['light']);

  phase = 'ROLE_REVEAL';
  let finishFlip;
  manager.play = async (_, key, options) => {
    assert.ok(options.canStart());
    audio.push(key);
    if (key === 'card-flip') finishFlip = options.onFinish;
    return true;
  };
  useFeedback(manager, false, null, true).feedback('reveal');
  finishFlip();
  assert.deepEqual(audio.slice(-2), ['card-flip', 'role-reveal']);
  assert.deepEqual(pulses, ['light']);
  useFeedback(manager, true, null, true).feedback('reveal');
  assert.deepEqual(pulses, ['light', 'heavy']);
  phase = 'NIGHT';
  useFeedback(manager, true, null, true).feedback('reveal');
  assert.equal(audio.filter(key => key === 'card-flip').length, 2);
});
