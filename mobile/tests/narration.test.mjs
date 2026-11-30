import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import test from 'node:test';
import { AudioManager } from '../src/audio/manager.ts';
import { createBilingualNarrationTimeline, createNarrationTimeline, localizedNarrationKey, narrationEvents, narrationKey } from '../src/audio/narration.ts';
import { defaults } from '../src/audio/preferences.ts';

const source = path => new URL(path, import.meta.url);
const index = JSON.parse(await readFile(source('../src/audio/narrationIndex.json'), 'utf8'));
const scene = (phase, fields = {}) => ({ phase, round: 1, ...fields });
const flush = () => new Promise(resolve => setImmediate(resolve));

test('all 160 production assets match the bilingual catalog, measured lengths and Metro imports', async () => {
  const catalog = JSON.parse(await readFile(source('../scripts/narration_catalog.json'), 'utf8'));
  const report = JSON.parse(await readFile(source('../scripts/narration_processing_report.json'), 'utf8'));
  const assets = await readFile(source('../src/audio/narrationAssets.ts'), 'utf8');
  assert.equal(report.length, 160);
  assert.equal(new Set(report.map(entry => entry.file)).size, 160);
  assert.equal(index.length, 80);
  assert.ok(report.reduce((bytes, entry) => bytes + entry.bytes, 6_535_329) < 30_000_000);
  for (const event of catalog.events) {
    const clip = index.find(item => item.id === event.id);
    assert.equal(clip.category, event.category);
    assert.equal(clip.priority, event.priority);
    for (const language of ['sr', 'en']) {
      const file = event.takes[language].filename.replace(/\.mp3$/, '.m4a');
      const item = report.find(entry => entry.file === file);
      assert.equal(item.language, language);
      const active = event.takes[language].active !== false;
      assert.equal(clip[language], active ? item.seconds : null);
      assert.ok(item.seconds > 0 && item.seconds <= item.max_seconds && item.peak_dbfs < 0);
      if (active) assert.equal((await stat(source('../assets/audio/narration/' + file))).size, item.bytes);
      assert.equal(assets.includes(`require('../../assets/audio/narration/${file}')`), active);
    }
  }
});

test('all public event categories have variants and announcements use only confirmed results', () => {
  const scenarios = [
    [scene('WAITING'), ['rematch']],
    [scene('ROLE_REVEAL'), ['game_start', 'role_reveal']],
    [scene('NIGHT'), ['night_start']],
    [scene('DISCUSSION'), ['discussion_start']],
    [scene('VOTING'), ['vote_start']],
    [scene('DAY_RESULTS', { departed: 1 }), ['morning_start', 'morning_no_deaths']],
    [scene('DAY_RESULTS', { eliminated: 1, revived: 1 }), ['morning_start', 'morning_one_death', 'public_revival']],
    [scene('DAY_RESULTS', { eliminated: 2 }), ['morning_start', 'morning_multiple_deaths']],
    [scene('VOTE_RESULTS', { voteOutcome: 'ELIMINATED' }), ['vote_elimination']],
    [scene('VOTE_RESULTS', { voteOutcome: 'TIE' }), ['vote_tie_no_elimination']],
    [scene('VOTE_RESULTS', { voteOutcome: 'SKIPPED' }), ['vote_no_elimination']],
    [scene('VOTE_RESULTS', { voteOutcome: 'NO_VOTES' }), ['vote_no_elimination']],
    ...['MAFIA', 'TOWN', 'SERIAL_KILLER', 'EXECUTIONER', 'JESTER', 'DRAW'].map(winner => [
      scene('GAME_OVER', { winner }), [winner === 'DRAW' ? 'game_draw' : `win_${winner.toLowerCase()}`],
    ]),
  ];
  for (const [snapshot, events] of scenarios) assert.deepEqual(narrationEvents(snapshot), events);
  assert.deepEqual(new Set(scenarios.flatMap(([, events]) => events)), new Set(index.map(clip => clip.category)));
  assert.deepEqual(narrationEvents(scene('GAME_OVER')), []);
});

test('night variants are stable and private actions, mafia runoffs and refreshing never announce again', () => {
  const timeline = createNarrationTimeline(index);
  const first = timeline.observe('a', scene('NIGHT'), true)[0];
  const roles = 'MAFIOSO SILENCER CLEANER FRAMER INFORMANT HYPNOTIST CIVILIAN DOCTOR DETECTIVE JOURNALIST JAILOR SHERIFF PRIEST BODYGUARD MAYOR JESTER SERIAL_KILLER EXECUTIONER MIMIC'.split(' ');
  assert.equal(roles.length, 19);
  for (const role of roles) {
    for (const runoff of [0, 1, 2]) {
      assert.equal(timeline.observe('a', scene('NIGHT', { role, runoff, target: 'private' })), null);
    }
  }
  const second = timeline.observe('a', scene('NIGHT', { round: 2 }))[0];
  const third = timeline.observe('a', scene('NIGHT', { round: 3 }))[0];
  assert.notEqual(first.id, second.id);
  assert.notEqual(second.id, third.id);
  assert.equal(createNarrationTimeline(index).observe('a', scene('NIGHT'), true)[0].id, first.id);
  assert.equal(narrationKey(second, 'sr', 15), second.sr === null ? undefined : second.id + '-sr');
  assert.equal(narrationKey(second, 'en', 15), second.id + '-en');
  assert.equal(narrationKey(second, 'en', 0.1), undefined);
});

test('reconnect and handoff establish a silent baseline, while observed rematch and start use the new context', () => {
  const timeline = createNarrationTimeline(index);
  assert.deepEqual(timeline.observe('game1', scene('DISCUSSION')), []);
  assert.equal(timeline.observe('game1', scene('VOTING'))[0].category, 'vote_start');
  timeline.reset();
  assert.deepEqual(timeline.observe('game1', scene('VOTING')), []);
  assert.deepEqual(createNarrationTimeline(index).observe('game1', scene('VOTING')), []);
  assert.equal(timeline.observe('game1', scene('GAME_OVER', { winner: 'TOWN' }))[0].priority, 100);
  assert.equal(timeline.observe('lobby', scene('WAITING'), true)[0].category, 'rematch');
  assert.equal(timeline.observe('game2', scene('ROLE_REVEAL'), true)[0].category, 'game_start');
});

test('queued speech uses the next language, releases stale voices and stops independently', async () => {
  const players = [];
  const manager = new AudioManager({
    async load(source, options) {
      const player = { source, options, volume() {}, play() { this.played = true; }, release() { this.released = true; } };
      players.push(player);
      return player;
    },
  }, { music: 'music', sr: 'sr', en: 'en' }, defaults());
  manager.setScope('game1');
  await manager.play('MUSIC', 'music');
  let language = 'sr';
  let active = true;
  const next = { resolve: () => language, canStart: () => active };
  manager.enqueueNarration(next);
  manager.enqueueNarration(next);
  await flush();
  language = 'en';
  assert.equal(players[1].source, 'sr');
  assert.equal(players[1].released, undefined);
  players[1].options.ended();
  await flush();
  assert.equal(players[2].source, 'en');
  players[2].options.ended();
  manager.enqueueNarration(next);
  active = false;
  await flush();
  assert.equal(players[3].released, true);
  assert.equal(players[3].played, undefined);
  manager.setPreferences({ ...defaults(), NARRATOR: { enabled: false, volume: 1 } });
  manager.enqueueNarration('en');
  await flush();
  assert.equal(players.length, 4);
  assert.equal(players[0].released, undefined);
  manager.setScope(null);
  assert.equal(players[0].released, true);
});

for (const [winner, stem] of Object.entries({
  TOWN: 'win_town', MAFIA: 'win_mafia', SERIAL_KILLER: 'win_killer',
  JESTER: 'win_jester', EXECUTIONER: 'win_exec', DRAW: 'draw',
})) {
  test(`${winner} selects only its two public finales in both languages, without replay`, async () => {
    const assets = await readFile(source('../src/audio/narrationAssets.ts'), 'utf8');
    const seen = new Set();
    for (const context of ['finale-a', 'finale-b']) {
      const timeline = createNarrationTimeline(index);
      timeline.observe(context, scene('VOTE_RESULTS', { voteOutcome: 'ELIMINATED' }));
      const [clip, ...other] = timeline.observe(context, scene('GAME_OVER', { winner }));
      assert.deepEqual(other, []);
      assert.match(clip.id, new RegExp(`^${stem}_0[12]$`));
      seen.add(clip.id);
      for (const lang of ['sr', 'en']) {
        const key = narrationKey(clip, lang, Infinity);
        assert.equal(key, `${clip.id}-${lang}`);
        assert.ok(assets.includes(`'${key}': require('../../assets/audio/narration/${key}.m4a')`));
      }
      assert.equal(timeline.observe(context, scene('GAME_OVER', { winner })), null);
      timeline.reset();
      assert.deepEqual(timeline.observe(context, scene('GAME_OVER', { winner })), []);
    }
    assert.deepEqual([...seen].sort(), [`${stem}_01`, `${stem}_02`]);
  });
}

test('an archived variant stays eligible in English only and queued speech selects the new language', async () => {
  const archived = index.find(clip => clip.id === 'dark_04');
  const active = index.find(clip => clip.id === 'night_01');
  const timeline = createBilingualNarrationTimeline([archived, { ...active, en:null }]);
  const night = scene('NIGHT');
  const [choices] = timeline.observe('room', night, true);
  assert.equal(choices.sr.category, choices.en.category);
  assert.equal(localizedNarrationKey(choices, 'sr', 15), 'night_01-sr');
  assert.equal(localizedNarrationKey(choices, 'en', 15), 'dark_04-en');
  assert.equal(narrationKey(archived, 'sr', 15), undefined);
  assert.equal(timeline.observe('room', night), null);
  const [englishOnly] = createBilingualNarrationTimeline([archived]).observe('room', night, true);
  assert.equal(localizedNarrationKey(englishOnly, 'sr', 15), undefined);

  const players = [];
  const manager = new AudioManager({
    async load(source, options) {
      players.push({ source, options });
      return { play() {}, release() {}, volume() {} };
    },
  }, { 'night_01-sr': 'SR', 'dark_04-en': 'EN' }, defaults());
  manager.setScope('room');
  let language = 'sr';
  manager.enqueueNarration({ resolve: () => localizedNarrationKey(choices, language, 15), canStart: () => true });
  manager.enqueueNarration({ resolve: () => localizedNarrationKey(choices, language, 15), canStart: () => true });
  await flush();
  language = 'en';
  assert.deepEqual(players.map(player => player.source), ['SR']);
  players[0].options.ended();
  await flush();
  assert.deepEqual(players.map(player => player.source), ['SR', 'EN']);
  manager.stopAll();
});

test('one active Serbian Executioner variant remains usable if its alternative is disabled', () => {
  const clips = index.filter(clip => clip.category === 'win_executioner').map(clip =>
    clip.id === 'win_exec_01' ? { ...clip, sr:null } : clip);
  const finale = scene('GAME_OVER', { winner:'EXECUTIONER' });
  const english = new Set();
  for (const context of ['finale-a', 'finale-b']) {
    const [choices] = createBilingualNarrationTimeline(clips).observe(context, finale, true);
    assert.equal(localizedNarrationKey(choices, 'sr', Infinity), 'win_exec_02-sr');
    english.add(localizedNarrationKey(choices, 'en', Infinity));
  }
  assert.deepEqual([...english].sort(), ['win_exec_01-en', 'win_exec_02-en']);
});

test('all 159 active clips are reachable through public events in their own language', () => {
  const scenes = [
    scene('WAITING'), scene('ROLE_REVEAL'), scene('NIGHT'), scene('NIGHT', { round:2 }),
    scene('DAY_RESULTS', { eliminated:0 }), scene('DAY_RESULTS', { eliminated:1, revived:1 }),
    scene('DAY_RESULTS', { eliminated:2 }), scene('DISCUSSION'), scene('VOTING'),
    ...['ELIMINATED','TIE','NO_VOTES'].map(voteOutcome => scene('VOTE_RESULTS', { voteOutcome })),
    ...['MAFIA','TOWN','JESTER','SERIAL_KILLER','EXECUTIONER','DRAW'].map(winner => scene('GAME_OVER', { winner })),
  ];
  for (const language of ['sr','en']) {
    const reached = new Set();
    for (let i = 0; i < 512; ++i) {
      for (const snapshot of scenes) {
        const timeline = createNarrationTimeline(index, language);
        for (const clip of timeline.observe(`room-${i}`, snapshot, true)) reached.add(clip.id);
      }
    }
    assert.deepEqual(reached, new Set(index.filter(clip => clip[language] !== null).map(clip => clip.id)));
    assert.equal(reached.size, language === 'sr' ? 79 : 80);
  }
});
