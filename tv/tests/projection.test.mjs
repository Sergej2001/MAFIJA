import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProjectionCursor, joinLink, secondsRemaining, timerAt } from '../dist/projection.js';

const snapshot = (publicRevision, gameId = 'game-1', overrides = {}) => ({
  schemaVersion: 1, cinemaGeneration: 'tv-1', publicRevision, audioSequence: publicRevision,
  serverNow: '2026-12-01T00:00:00Z',
  state: { gameId, phase: 'VOTING', deadline: '2026-12-01T00:00:15Z' },
  ...overrides,
});

test('cursor rejects stale request, revision, game context, sequence, generation and schema', () => {
  const cursor = createProjectionCursor();
  assert.equal(cursor.apply(snapshot(4), 4), true);
  assert.equal(cursor.apply(snapshot(7), 3), false);
  assert.equal(cursor.apply(snapshot(3), 5), false);
  assert.equal(cursor.apply(snapshot(4, 'game-2'), 6), false);
  assert.equal(cursor.apply(snapshot(5, 'game-1', { audioSequence: 2 }), 7), false);
  assert.equal(cursor.apply(snapshot(5, 'game-1', { cinemaGeneration: 'other' }), 8), false);
  assert.equal(cursor.apply(snapshot(5, 'game-1', { schemaVersion: 2 }), 9), false);
  assert.equal(cursor.apply(snapshot(4), 10), true);
});

test('confirmed rematch and explicit new authorization advance without accepting old responses', () => {
  const cursor = createProjectionCursor();
  assert.ok(cursor.apply(snapshot(4), 1));
  assert.ok(cursor.apply(snapshot(5, null), 2));
  assert.ok(cursor.apply(snapshot(6, 'game-2'), 3));
  assert.equal(cursor.apply(snapshot(7, 'game-1'), 4), false);
  cursor.clear();
  assert.equal(cursor.apply(snapshot(5, 'game-1'), 2), false);
  assert.ok(cursor.apply(snapshot(8, 'game-2', { cinemaGeneration: 'tv-2' }), 5));
  assert.equal(cursor.apply(snapshot(9), 6), false);
});

test('timer uses server offset and monotonic time, clamps to zero and hides private night deadlines', () => {
  const current = snapshot(1);
  assert.equal(timerAt(current, 35000), 50000);
  assert.equal(secondsRemaining(50000, 40320), 10);
  assert.equal(secondsRemaining(50000, 51320), 0);
  assert.equal(timerAt({ ...current, state: { ...current.state, phase: 'NIGHT' } }, 35000), null);
});

test('QR payload carries only a valid six-digit room code', () => {
  assert.equal(joinLink('123456'), 'mobile://join-room?roomCode=123456');
  assert.throws(() => joinLink('123456&token=abc'));
});
