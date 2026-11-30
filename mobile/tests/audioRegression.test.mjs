import assert from 'node:assert/strict';
import test from 'node:test';
import { createEffectTimeline, createPublicEffectQueue, effectAssets } from '../src/audio/effects.ts';
import { AudioManager } from '../src/audio/manager.ts';
import { createBilingualNarrationTimeline, localizedNarrationKey } from '../src/audio/narration.ts';
import { defaults } from '../src/audio/preferences.ts';
import { createScenePlayback } from '../src/audio/scenes.ts';

const flush = () => new Promise(resolve => setImmediate(resolve));
const scene = (phase, fields = {}) => ({ phase, round:1, winner:null, votingDeadline:null, ...fields });

test('three public audio scopes discard old voices, queued effects and pending narration together', async () => {
  let allowed = true;
  let nextLoading;
  let live = new Set();
  const played = [];
  const sources = ['night','rain','reveal','lobby','home','win-town','start','cards-deal','city','voting',
    'night-bell','birds','town-bell','morning','finish','night-cue-sr','night-cue-en'];
  const manager = new AudioManager({
    load(source, options) {
      const voice = { play() { played.push(source); }, pause() {}, volume() {},
        release() { assert.ok(live.delete(voice), 'released twice'); } };
      live.add(voice);
      if (source.startsWith('night-cue')) return new Promise(resolve => { nextLoading = () => resolve(voice); });
      return Promise.resolve(voice);
    },
  }, Object.fromEntries([...sources, ...Object.values(effectAssets)].map(key => [key,key])), defaults());
  const scenes = createScenePlayback(manager, () => allowed, () => 0);
  const effects = createEffectTimeline();
  const queue = createPublicEffectQueue(manager, () => allowed);
  const narrator = createBilingualNarrationTimeline([{
    category:'night_start', id:'night-cue', priority:50, sr:1, en:1,
  }]);
  for (let game = 1; game <= 3; game++) {
    const id = `game-${game}`;
    allowed = true;
    manager.setScope(id);
    for (const snapshot of [
      scene('ROLE_REVEAL'), scene('NIGHT'), scene('DAY_RESULTS', { eliminated:1, revived:1 }),
      scene('DISCUSSION'), scene('VOTING'), scene('NIGHT', { round:2 }),
    ]) {
      scenes.observe(id, snapshot);
      queue.enqueue(effects.observe(id, snapshot, []));
      const choices = narrator.observe(id, snapshot);
      for (const choice of choices ?? []) {
        manager.enqueueNarration({ resolve:() => localizedNarrationKey(choice, game === 2 ? 'en' : 'sr', 5),
          canStart:() => allowed });
      }
      await flush();
      if (snapshot.phase === 'NIGHT' && snapshot.round === 1) { nextLoading(); await flush(); }
    }
    assert.ok(nextLoading);
    allowed = false;
    queue.reset();
    scenes.reset();
    effects.reset();
    narrator.reset();
    manager.setScope(null);
    nextLoading();
    await flush();
    nextLoading = null;
    assert.deepEqual(manager.diagnostics().players, []);
    assert.deepEqual(manager.diagnostics().loading, []);
    assert.deepEqual(manager.diagnostics().narration, []);
    assert.equal(live.size, 0);
  }
  assert.deepEqual(played.filter(key => key.startsWith('night-cue')), ['night-cue-sr','night-cue-en','night-cue-sr']);
});

test('private role, target, action, result and transformation do not alter audio for identical public scenes', () => {
  const roles = 'MAFIOSO SILENCER CLEANER FRAMER INFORMANT HYPNOTIST CIVILIAN DOCTOR DETECTIVE JOURNALIST JAILOR SHERIFF PRIEST BODYGUARD MAYOR JESTER SERIAL_KILLER EXECUTIONER MIMIC'.split(' ');
  function observation(privateFields) {
    const effects = createEffectTimeline();
    const narrator = createBilingualNarrationTimeline([{ category:'public_revival', id:'revive', priority:50, sr:1, en:1 }]);
    const scenes = [
      scene('NIGHT', { nightDeadline:null }), scene('DAY_RESULTS', { eliminated:1, revived:1 }),
      scene('VOTE_RESULTS', { voteOutcome:'ELIMINATED' }), scene('GAME_OVER', { winner:'TOWN' }),
    ];
    return scenes.map(snapshot => {
      const value = { ...snapshot, ...privateFields };
      return [effects.observe('game', value, []), narrator.observe('game', value),
        effects.tick(0)];
    });
  }
  const baseline = observation({});
  assert.equal(roles.length, 19);
  for (const role of roles) assert.deepEqual(observation({
    role, selectedTargetId:'target', actionConfirmed:true, skipped:true,
    result:'secret', transformedRole:'secret', departed:'member',
  }), baseline);
});

test('Expo adapter removes timers and the native listener both before and after loading', async () => {
  const { readFile } = await import('node:fs/promises');
  const { default: ts } = await import('typescript');
  const source = await readFile(new URL('../src/audio/expoAdapter.ts', import.meta.url), 'utf8');
  const script = ts.transpileModule(source.replace(/^import .*\n/gm, '').replace('export const','const'), {
    compilerOptions:{ target:ts.ScriptTarget.ES2022 },
  }).outputText;
  const timers = new Set();
  const allocations = [];
  const adapter = new Function('createAudioPlayer','setAudioModeAsync','setTimeout','clearTimeout',
    script + '\nreturn expoAudioAdapter;')(
    () => {
      const native = { currentStatus:{isLoaded:false}, removed:0, released:0,
        addListener(_, callback) {
          this.listener = callback;
          return { remove:() => { this.removed++; } };
        },
        play() {}, pause() {}, release() { this.released++; },
      };
      allocations.push(native);
      return native;
    }, async () => {}, callback => { timers.add(callback); return callback; },
    callback => timers.delete(callback),
  );
  const cancelled = new AbortController();
  const opts = { loop:true, ended() {}, failed() {}, interrupted() {}, signal:cancelled.signal };
  const pending = adapter.load(1, opts);
  const rejected = assert.rejects(pending, /Audio unavailable/);
  await flush();
  cancelled.abort();
  await rejected;
  assert.equal(allocations[0].removed, 1);
  assert.equal(allocations[0].released, 1);
  assert.equal(timers.size, 0);

  const loading = adapter.load(2, { ...opts, signal:new AbortController().signal });
  await flush();
  allocations[1].listener({isLoaded:true});
  const ready = await loading;
  ready.play();
  assert.equal(timers.size, 1);
  ready.release();
  ready.release();
  assert.equal(allocations[1].removed, 1);
  assert.equal(allocations[1].released, 1);
  assert.equal(timers.size, 0);
});
