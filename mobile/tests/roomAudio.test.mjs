import test from 'node:test';
import assert from 'node:assert/strict';
import { localGrantDeadline } from '../src/audio/lease.ts';
import { AudioManager } from '../src/audio/manager.ts';
import { defaults } from '../src/audio/preferences.ts';

const grant = {
  contextId: 'context', gameId: 'game', epoch: 4, sequence: 2,
  serverTime: '2026-11-30T00:00:00Z', expiresAt: '2026-11-30T00:00:05Z',
};
const expected = { contextId: 'context', gameId: 'game', epoch: 4, sequence: 2 };

test('deadline uses the monotonic send time and a safety margin regardless of latency', () => {
  assert.equal(localGrantDeadline(grant, 1000, 1600, expected), 5650);
  assert.equal(localGrantDeadline(grant, 1000, 5650, expected), null);
});

test('late audio responses from an older game, room scope, generation or sequence cannot grant playback', () => {
  for (const old of [{ contextId: 'old' }, { gameId: null }, { epoch: 3 }, { sequence: 1 },
    { expiresAt: '2026-11-30T00:00:06Z' }, { serverTime: 'invalid' }]) {
    assert.equal(localGrantDeadline({ ...grant, ...old }, 1000, 1100, expected), null);
  }
});

function player() {
  return {
    playing: false,
    released: false,
    volumeLevel: 0,
    play() { this.playing = true; },
    pause() { this.playing = false; },
    release() { this.playing = false; this.released = true; },
    volume(value) { this.volumeLevel = value; },
  };
}

test('a public clip loaded just after the local deadline is released before native play', async () => {
  const track = player();
  let resolve;
  let eligible = true;
  const manager = new AudioManager({ load: () => new Promise(done => { resolve = done; }) }, { tone: 1 }, defaults());
  manager.setScope('session');
  const pending = manager.play('MUSIC', 'tone', { canStart: () => eligible });
  eligible = false;
  resolve(track);
  assert.equal(await pending, false);
  assert.equal(track.playing, false);
  assert.equal(track.released, true);
});

test('stopping the public bus leaves the private bus and its preferences intact', async () => {
  const local = player();
  const broadcast = player();
  const preferences = { ...defaults(), SOUND_EFFECTS: { enabled: true, volume: .17 } };
  const privateManager = new AudioManager({ load: async () => local }, { tone: 1 }, preferences);
  const publicManager = new AudioManager({ load: async () => broadcast }, { tone: 1 }, preferences);
  privateManager.setScope('room');
  publicManager.setScope('lease');
  await privateManager.play('SOUND_EFFECTS', 'tone');
  await publicManager.play('MUSIC', 'tone');
  publicManager.setScope(null);
  assert.equal(local.playing, true);
  assert.equal(local.volumeLevel, .17);
  assert.equal(broadcast.released, true);
  privateManager.stopAll();
});

test('readiness ordering survives rapid lifecycle flips and resets only for a new instance', async () => {
  const { createReadinessCommands } = await import('../src/audio/lease.ts');
  const current = createReadinessCommands('first');
  const commands = [
    current('READY', 1), current('UNAVAILABLE', 2), current('READY', 2),
    current('UNAVAILABLE', 2), current('READY', 2),
  ];
  assert.deepEqual(commands.map(command => command.readinessSequence), [1, 2, 3, 4, 5]);
  assert.ok(commands.every(command => command.instanceId === 'first' && !('sequence' in command)));
  const restarted = createReadinessCommands('second');
  assert.deepEqual(restarted('READY', 2), { action: 'READY', instanceId: 'second', revision: 2, readinessSequence: 1 });
});
