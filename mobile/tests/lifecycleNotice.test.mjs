import assert from 'node:assert/strict';
import test from 'node:test';

import { currentLifecycleNotice } from '../src/services/lifecycleNotice.ts';

test('returns the revived player notice only in the morning snapshot for that round', () => {
  const lifecycleNotice = { phase: 'DAY_RESULTS', round: 2, revived: true, revivedSomeone: false, transformed: false };
  const role = { gameId: 'current', lifecycleNotice };
  const game = { gameId: 'current', phase: 'DAY_RESULTS', round: 2 };
  assert.equal(currentLifecycleNotice(role, game), lifecycleNotice);
  assert.equal(currentLifecycleNotice(role, { ...game, phase: 'DISCUSSION' }), undefined);
  assert.equal(currentLifecycleNotice(role, { ...game, round: 3 }), undefined);
  assert.equal(currentLifecycleNotice(role, { ...game, gameId: 'rematch' }), undefined);
  assert.equal(currentLifecycleNotice({ gameId: 'current' }, game), undefined);
});

test('shows a daytime transformation from a fresh private response during vote results', () => {
  const notice = { phase: 'VOTE_RESULTS', round: 1, revived: false, revivedSomeone: false, transformed: true };
  const role = { gameId: 'current', role: 'MAFIOSO', lifecycleNotice: notice };
  assert.equal(currentLifecycleNotice(role, { gameId: 'current', round: 1, phase: 'VOTE_RESULTS' }), notice);
  assert.equal(currentLifecycleNotice(role, { gameId: 'current', round: 2, phase: 'NIGHT' }), undefined);
});

test('scopes the private Silencer notice to its results phase, round and game', () => {
  for (const phase of ['DAY_RESULTS', 'VOTE_RESULTS']) {
    const game = { gameId: 'current', round: 1, phase };
    const notice = { phase, round: 1, revived: false, revivedSomeone: false, transformed: false, silencerTransformed: true };
    const role = { gameId: 'current', lifecycleNotice: notice };

    assert.equal(currentLifecycleNotice(role, game), notice);
    assert.equal(currentLifecycleNotice(role, { ...game, phase: 'DISCUSSION' }), undefined);
    assert.equal(currentLifecycleNotice(role, { ...game, round: 2 }), undefined);
    assert.equal(currentLifecycleNotice(role, { ...game, gameId: 'rematch' }), undefined);
    assert.equal(currentLifecycleNotice({ gameId: 'current' }, game), undefined);
  }
});
