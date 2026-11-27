import assert from 'node:assert/strict';
import test from 'node:test';

import { nightTranslations } from '../src/i18n/nightTranslations.ts';
import { canShowNightAbilityNotice } from '../src/services/nightAbilityNotice.ts';

const morning = { gameId: 'current', round: 2, phase: 'DAY_RESULTS', nightAbilityBlocked: true };

test('uses the private flag from a reloaded morning and ignores an absent flag', () => {
  assert.equal(canShowNightAbilityNotice({ ...morning }, 'current', 2), true);
  assert.equal(canShowNightAbilityNotice({ ...morning, nightAbilityBlocked: undefined }, 'current', 2), false);
  assert.equal(canShowNightAbilityNotice(null, 'current', 2), false);
});

test('does not render during a night or discussion or use old rounds and games', () => {
  for (const phase of ['NIGHT', 'DISCUSSION', 'VOTING', 'GAME_OVER']) {
    assert.equal(canShowNightAbilityNotice({ ...morning, phase }, 'current', 2), false);
  }
  assert.equal(canShowNightAbilityNotice(morning, 'current', 3), false);
  assert.equal(canShowNightAbilityNotice(morning, 'rematch', 2), false);
});

test('localizes a generic notice without naming the blocker', () => {
  assert.equal(nightTranslations.sr.abilityBlocked, 'Tvoja noćna sposobnost je blokirana.');
  assert.equal(nightTranslations.en.abilityBlocked, 'Your night ability was blocked.');
});

test('shows one generic shield notice for the restored morning and scopes it to the current game and round', () => {
  const state = { gameId: 'current', round: 2, phase: 'DAY_RESULTS', shieldSpentTonight: true };
  const show = (snapshot, gameId = 'current', round = 2) =>
    canShowNightAbilityNotice(snapshot, gameId, round, 'shieldSpentTonight');

  assert.equal(show({ ...state }), true);
  assert.equal(show({ ...state, phase: 'NIGHT' }), false);
  assert.equal(show({ ...state, phase: 'DISCUSSION' }), false);
  assert.equal(show({ ...state, shieldSpentTonight: undefined }), false);
  assert.equal(show(state, 'rematch'), false);
  assert.equal(show(state, 'current', 3), false);
  assert.equal(nightTranslations.sr.shieldSpentTitle, 'Tvoj štit je potrošen!');
  assert.equal(nightTranslations.en.shieldSpentTitle, 'Your shield has been used!');
  assert.equal(nightTranslations.sr.shieldSpentDescription,
    'Preživeo si napad tokom prethodne noći zahvaljujući svojoj ličnoj zaštiti. Od sada više nemaš lični štit.');
  assert.equal(nightTranslations.en.shieldSpentDescription,
    'You survived an attack last night thanks to your personal protection. Your personal shield is no longer available.');
});

test('restores the Executioner transformation notice only for the same game and morning round', () => {
  const morning = { gameId: 'game-a', round: 1, phase: 'DAY_RESULTS', executionerBecameJester: true };
  const notice = 'executionerBecameJester';
  assert.equal(canShowNightAbilityNotice(morning, 'game-a', 1, notice), true);
  assert.equal(canShowNightAbilityNotice(morning, 'game-a', 2, notice), false);
  assert.equal(canShowNightAbilityNotice(morning, 'game-b', 1, notice), false);
  assert.equal(canShowNightAbilityNotice({ ...morning, phase: 'DISCUSSION' }, 'game-a', 1, notice), false);
  assert.equal(canShowNightAbilityNotice({ ...morning, executionerBecameJester: undefined }, 'game-a', 1, notice), false);
  assert.equal(nightTranslations.sr.executionerTransformedTitle, 'Tvoja meta je eliminisana!');
  assert.equal(nightTranslations.en.executionerTransformedTitle, 'Your target has been eliminated!');
});
