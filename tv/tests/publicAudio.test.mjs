import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { test } from 'node:test';
import { createPublicPlayer } from '../dist/audio/public-player.js';

function fixture() {
  const attempts = [];
  let permitted = true;
  const adapter = {
    allowed: () => permitted,
    load: async (source, options) => {
      const item = { source, options, playing: false };
      attempts.push(item);
      return {
        play() { item.playing = true; }, pause() { item.playing = false; },
        release() { item.playing = false; }, volume() {},
      };
    },
  };
  return { player: createPublicPlayer(adapter), attempts, revoke: () => { permitted = false; } };
}

const scene = (phase, round = 1, extra = {}) => ({
  phase, round, votingDeadline: null, phaseDeadline: null, winner: null, ...extra,
});
const narration = attempts => attempts.filter(item => item.source.includes('/narration/'));

test('baseline skips old cues, uses priority and language for subsequent public narration, and ignores stale events', async () => {
  const f = fixture();
  try {
    f.player.observe('game-1', 1, scene('WAITING', 0), Date.now());
    await setImmediate();
    assert.deepEqual(narration(f.attempts), []);
    assert.equal(f.player.diagnostics().lastError, null);
    f.player.observe('game-1', 2, scene('ROLE_REVEAL'), Date.now());
    await setImmediate();
    const intro = narration(f.attempts).at(-1);
    assert.match(intro.source, /\/start_\d+-sr\.m4a$/);
    assert.equal(intro.playing, true);
    f.player.setLanguage('en');
    f.player.observe('game-1', 2, scene('ROLE_REVEAL'), Date.now());
    f.player.observe('game-0', 1, scene('GAME_OVER', 1, { winner: 'MAFIA' }), Date.now());
    await setImmediate();
    assert.equal(narration(f.attempts).length, 1);
    intro.options.ended();
    await setImmediate();
    assert.match(narration(f.attempts).at(-1).source, /\/role_\d+-en\.m4a$/);
    f.player.observe('game-2', 3, scene('NIGHT'), Date.now());
    await setImmediate();
    assert.equal(narration(f.attempts).length, 2);
    assert.ok(narration(f.attempts).every(item => !item.playing));
  } finally {
    f.player.stop();
  }
});

test('private deadlines and activity cannot enqueue night cues, and stopped permission clears queues', async () => {
  const f = fixture();
  try {
    f.player.observe('game-1', 1, scene('NIGHT'), Date.now());
    await setImmediate();
    const count = f.attempts.length;
    for (let i = 0; i < 19; i++) {
      f.player.observe('game-1', 1, scene('NIGHT', 1, {
        nightDeadline: new Date(Date.now() + 1000).toISOString(), selectedTarget: i, ready: true,
      }), Date.now());
    }
    await setImmediate();
    assert.equal(f.attempts.length, count);
    assert.deepEqual(narration(f.attempts), []);
    f.revoke();
    f.player.stop();
    f.player.observe('game-1', 2, scene('DAY_RESULTS', 1, { eliminated: 1 }), Date.now());
    await setImmediate();
    assert.equal(f.attempts.length, count);
    assert.ok(f.attempts.every(item => !item.playing));
    assert.deepEqual(f.player.diagnostics().narration, []);
  } finally {
    f.player.stop();
  }
});
