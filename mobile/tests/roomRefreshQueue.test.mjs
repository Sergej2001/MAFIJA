import assert from 'node:assert/strict';
import test from 'node:test';

import { createRoomRefreshQueue } from '../src/services/roomRefreshQueue.ts';

function setup() {
  const requests = [];
  const applied = [];
  const queue = createRoomRefreshQueue(async signal => {
    const snapshot = await new Promise(resolve => {
      requests.push({ signal, resolve });
    });
    if (!signal.aborted) applied.push(snapshot);
  });
  return { queue, requests, applied };
}

test('coalesces WebSocket events into one follow-up HTTP request', async () => {
  const { queue, requests, applied } = setup();
  const first = queue.refresh();
  await queue.refresh();
  await queue.refresh();
  assert.equal(requests.length, 1);

  requests[0].resolve('role-reveal');
  await first;
  assert.equal(requests.length, 2);
  requests[1].resolve('night');
  await Promise.resolve();
  assert.deepEqual(applied, ['role-reveal', 'night']);
});

test('foreground refresh supersedes an outstanding response from the previous game', async () => {
  const { queue, requests, applied } = setup();
  const oldRequest = queue.refresh();
  const foreground = queue.refresh(true);
  assert.equal(requests[0].signal.aborted, true);

  requests[1].resolve('new-game');
  await foreground;
  requests[0].resolve('old-game');
  await oldRequest;
  assert.deepEqual(applied, ['new-game']);
});

test('backgrounding discards the old response and its queued work', async () => {
  const { queue, requests, applied } = setup();
  const oldRequest = queue.refresh();
  await queue.refresh();
  queue.cancel();

  requests[0].resolve('old-phase');
  await oldRequest;
  assert.equal(requests[0].signal.aborted, true);
  assert.equal(requests.length, 1);
  assert.deepEqual(applied, []);
});
