import assert from 'node:assert/strict';
import test from 'node:test';

import { nightTranslations } from '../src/i18n/nightTranslations.ts';
import { isValidJournalistPair, toggleJournalistTarget } from '../src/services/journalistTargets.ts';
import { visiblePrivateNightReports } from '../src/services/privateNightReports.ts';

const players = ['ana', 'boris', 'cvetko'].map(id => ({ id, nickname: id }));

test('counts draft targets and only accepts a complete, distinct and available pair', () => {
  const empty = [];
  assert.equal(isValidJournalistPair(empty, players), false);
  const first = toggleJournalistTarget(empty, 'ana', players);
  assert.deepEqual(first, ['ana']);
  assert.equal(isValidJournalistPair(first, players), false);
  const pair = toggleJournalistTarget(first, 'boris', players);
  assert.deepEqual(pair, ['ana', 'boris']);
  assert.equal(isValidJournalistPair(pair, players), true);
  assert.equal(isValidJournalistPair(['ana', 'ana'], players), false);
  assert.equal(isValidJournalistPair(['ana', 'unavailable'], players), false);
  assert.equal(isValidJournalistPair(pair, players.slice(0, 1)), false);
  assert.equal(toggleJournalistTarget(pair, 'cvetko', players), pair);
});

test('starts editing from a restored pair without changing the accepted server selection', () => {
  const restored = Object.freeze(['ana', 'boris']);
  const draft = toggleJournalistTarget(restored, 'ana', players);
  const updated = toggleJournalistTarget(draft, 'cvetko', players);
  assert.deepEqual(restored, ['ana', 'boris']);
  assert.deepEqual(updated, ['boris', 'cvetko']);
  assert.equal(isValidJournalistPair(updated, players), true);
  assert.equal(toggleJournalistTarget(draft, 'unavailable', players), draft);
});

test('filters history by current game and morning round after reconnect or rematch', () => {
  const older = { round: 1, first: players[0], second: players[2], sameTeam: false };
  const latest = { round: 2, first: players[0], second: players[1], sameTeam: true };
  const snapshot = { gameId: 'first-game', reports: [older, latest] };

  assert.deepEqual(visiblePrivateNightReports(snapshot, 'first-game'), [older, latest]);
  assert.deepEqual(visiblePrivateNightReports(snapshot, 'first-game', 2), [latest]);
  assert.deepEqual(visiblePrivateNightReports(snapshot, 'first-game', 3), []);
  assert.equal(visiblePrivateNightReports(snapshot, 'rematch', 1), null);
  assert.deepEqual(visiblePrivateNightReports({ gameId: 'rematch', reports: [] }, 'rematch'), []);
});

test('localizes the two comparison outcomes without identifying teams', () => {
  assert.equal(nightTranslations.sr.sameTeam, 'Pripadaju istom timu.');
  assert.equal(nightTranslations.sr.differentTeams, 'Pripadaju različitim timovima.');
  assert.equal(nightTranslations.en.sameTeam, 'They belong to the same team.');
  assert.equal(nightTranslations.en.differentTeams, 'They belong to different teams.');
});
