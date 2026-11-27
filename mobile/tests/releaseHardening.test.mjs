import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveApiConfiguration } from '../src/services/apiConfiguration.ts';
import { submitNightChoices } from '../src/services/nightSubmission.ts';
import { publishedReportRound, visiblePrivateNightReports } from '../src/services/privateNightReports.ts';
import { gameTranslations } from '../src/i18n/gameTranslations.ts';

test('LAN allows HTTP and distributed builds require explicit HTTPS and WSS', () => {
  assert.deepEqual(resolveApiConfiguration('http://127.0.0.1:8082/api/', false), {
    api: 'http://127.0.0.1:8082/api', websocket: 'ws://127.0.0.1:8082',
  });
  assert.equal(resolveApiConfiguration('http://127.0.0.1:8082/api', true), null);
  assert.equal(resolveApiConfiguration(undefined, true), null);
  assert.equal(resolveApiConfiguration('https://example.test/api', true).websocket, 'wss://example.test');
  assert.equal(resolveApiConfiguration('https://example.test/', true), null);
});

test('a network error preserves acceptance of the preceding action', async () => {
  const accepted = [];
  const result = await submitNightChoices(['vote', 'clean', 'next'], async choice => {
    if (choice === 'clean') throw new Error('offline');
    return choice;
  }, () => true, response => accepted.push(response));
  assert.deepEqual(result.statuses, ['accepted', 'unconfirmed', 'unsent']);
  assert.deepEqual(accepted, ['vote']);
});

test('an explicit server rejection is distinct from a lost acknowledgement', async () => {
  const error = { status: 409 };
  const result = await submitNightChoices(['vote', 'clean'], async choice => {
    if (choice === 'clean') throw error;
    return choice;
  }, () => true, () => {}, cause => cause === error);
  assert.deepEqual(result.statuses, ['accepted', 'rejected']);
});

test('a stale response cannot update state or send the next choice', async () => {
  const sent = [];
  const result = await submitNightChoices(['vote', 'clean'], async choice => {
    sent.push(choice);
    return { round: 1 };
  }, response => !response || response.round === 2, () => assert.fail('Applied a stale response'));
  assert.equal(result.complete, false);
  assert.deepEqual(result.statuses, ['unconfirmed', 'unsent']);
  assert.deepEqual(sent, ['vote']);
});

test('an open history refreshes once per published morning and rejects the rematched game', () => {
  const key = (phase, round) => publishedReportRound({ phase, round, gameId: 'first' }, 'first');
  assert.deepEqual([
    key('NIGHT', 1), key('DAY_RESULTS', 1), key('DISCUSSION', 1),
    key('NIGHT', 2), key('DAY_RESULTS', 2),
  ], [0, 1, 1, 1, 2]);
  assert.equal(visiblePrivateNightReports({ gameId: 'first', reports: [{ round: 1 }] }, 'second'), null);
});

test('all 19 roles have a matching Serbian and English description and icon', () => {
  const { sr, en } = gameTranslations;
  assert.deepEqual(Object.keys(sr.roles).sort(), Object.keys(en.roles).sort());
  assert.equal(Object.keys(sr.roles).length, 19);
  for (const role of Object.keys(sr.roles)) {
    assert.ok(sr.roles[role].description && en.roles[role].description);
    assert.equal(sr.roles[role].icon, en.roles[role].icon);
  }
});
