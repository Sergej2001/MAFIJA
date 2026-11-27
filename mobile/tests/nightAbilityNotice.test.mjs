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
