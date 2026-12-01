// Run against a loopback audio-pilot JAR and a disposable Chrome DevTools profile.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { audioCatalog } from '../dist-audio-pilot/shared-audio/catalog.js';

const origin = process.env.CINEMA_AUDIO_ORIGIN ?? 'http://127.0.0.1:18485';
const debuggerUrl = process.env.CINEMA_CHROME_DEBUG ?? 'http://127.0.0.1:18492';
const target = await fetch(debuggerUrl + '/json/new?about:blank', { method: 'PUT' }).then(response => response.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
const pending = new Map();
const routes = [];
let next = 0;
function send(method, params = {}) {
  const id = ++next;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  if (message.method === 'Network.requestWillBeSent') routes.push(new URL(message.params.request.url));
  const call = pending.get(message.id);
  if (!call) return;
  pending.delete(message.id);
  if (message.error) call.reject(Error(message.error.message));
  else call.resolve(message.result);
};

async function evaluate(expression, userGesture = false) {
  const reply = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture });
  assert.ok(!reply.exceptionDetails, reply.exceptionDetails?.text);
  return reply.result.value;
}

async function waitFor(predicate, message, limit = 8000) {
  const end = Date.now() + limit;
  while (Date.now() < end) {
    const value = await evaluate(predicate);
    if (value) return value;
    await delay(80);
  }
  assert.fail(message);
}

const read = "JSON.parse(document.querySelector('#audio-diagnostics')?.textContent || '{}')";
const check = (condition, message, limit) => waitFor(`((d) => ${condition})(${read})`, message, limit);
const click = (selector, gesture = false) =>
  evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`, gesture);
const set = (selector, value) => evaluate(`(() => {
  const element = document.querySelector(${JSON.stringify(selector)});
  element.value = ${JSON.stringify(value)};
  element.dispatchEvent(new Event('input', { bubbles: true }));
})()`);
const phase = name => click('[data-audio-phase="' + name + '"]');

async function verifyAssets() {
  const files = Object.values(audioCatalog);
  assert.equal(new Set(files).size, 199);
  const sha = data => createHash('sha256').update(data).digest('hex');
  for (let i = 0; i < files.length; i += 8) {
    await Promise.all(files.slice(i, i + 8).map(async path => {
      const response = await fetch(origin + path);
      assert.equal(response.status, 200, path);
      const served = Buffer.from(await response.arrayBuffer());
      const expected = await readFile(new URL('../../mobile/assets/' + path.slice('/tv/'.length), import.meta.url));
      assert.equal(sha(served), sha(expected), path);
    }));
  }
  console.log('PASS 199 same-origin audio assets, byte-identical to mobile sources');
}

try {
  await send('Network.enable');
  await send('Page.enable');
  await send('Page.bringToFront');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    const OriginalContext = globalThis.AudioContext;
    globalThis.AudioContext = class extends OriginalContext {
      constructor(...args) { super(...args); globalThis.pilotContext = this; }
      createAnalyser() {
        const analyser = super.createAnalyser();
        globalThis.pilotAnalyser = analyser;
        return analyser;
      }
      resume() {
        if (globalThis.forceAutoplayRejection) return Promise.reject(new DOMException('Blocked autoplay', 'NotAllowedError'));
        return super.resume();
      }
    };
  ` });
  await send('Page.navigate', { url: origin + '/tv/audio-pilot.html' });
  await waitFor("document.querySelector('#unlock')?.disabled === false", 'Pilot controls did not load');
  assert.equal(await evaluate('typeof globalThis.pilotContext'), 'undefined');
  assert.ok(!routes.some(url => url.pathname.endsWith('.m4a')), 'Audio loaded before a user gesture');
  await evaluate('globalThis.forceAutoplayRejection = true');
  await click('#unlock');
  await waitFor("document.querySelector('#audio-state').textContent.includes('nije odobrio')", 'Blocked autoplay was not handled');
  await evaluate('globalThis.forceAutoplayRejection = false');
  await click('#unlock', true);
  await check("d.graph?.permitted && d.peak > 0.0001 && d.graph.players.some(p => p.loop && p.source.endsWith('/lobby.m4a'))", 'Lobby loop did not produce samples');
  await set('#volume-master', '0');
  await check("d.graph.master === 0 && d.peak === 0", 'Master volume did not mute the common output');
  await set('#volume-master', '100');
  await check("d.peak > 0.0001", 'Master volume did not restore output');

  await phase('NIGHT');
  await check("d.playback.players.some(p => p.category === 'NARRATOR' && p.key.endsWith('-sr'))", 'Serbian narration did not play');
  await check("d.graph.players.some(p => p.source.endsWith('/night-bell.m4a'))", 'Public night effect did not play');
  await check("d.graph.players.some(p => p.loop && p.source.endsWith('/night.m4a') && p.gain > .075 && p.gain < .081) && d.graph.players.some(p => p.loop && p.source.endsWith('/rain.m4a') && p.gain > .030 && p.gain < .033)", 'Music and ambience did not duck for narration');
  await set('[data-category="MUSIC"]', '80');
  await set('[data-category="AMBIENCE"]', '50');
  await set('[data-category="NARRATOR"]', '50');
  await check("d.graph.players.some(p => p.source.endsWith('/night.m4a') && p.gain > .15 && p.gain < .16) && d.graph.players.some(p => p.source.endsWith('/rain.m4a') && p.gain > .044 && p.gain < .046) && d.graph.players.some(p => p.source.includes('/narration/') && p.gain === .5)", 'Independent category levels did not apply while ducked');
  await set('#narrator-language', 'en');
  const requested = routes.filter(url => url.pathname.includes('/narration/')).length;
  await phase('NIGHT');
  await delay(300);
  assert.equal(routes.filter(url => url.pathname.includes('/narration/')).length, requested, 'Same public event was replayed');
  await check("d.graph.players.some(p => p.source.endsWith('/night.m4a') && p.gain > .50)", 'Music did not recover after narration');
  await set('[data-category="SOUND_EFFECTS"]', '0');
  await phase('VOTING');
  await check("d.playback.players.some(p => p.category === 'NARRATOR' && p.key.endsWith('-en'))", 'English narration did not play');
  await check("d.graph.players.some(p => p.source.endsWith('/vote-start.m4a') && p.gain === 0)", 'Independent effects volume did not mute the cue');

  await check("d.peak > 0.0001", 'No signal before expiry test');
  await click('#expire');
  const silenceWhileMainThreadWasBlocked = await evaluate(`(() => {
    const until = performance.now() + 5300;
    while (performance.now() < until) { /* renderer thread continues without JS timers */ }
    const samples = new Float32Array(2048);
    globalThis.pilotAnalyser.getFloatTimeDomainData(samples);
    return samples.every(value => value === 0);
  })()`);
  assert.ok(silenceWhileMainThreadWasBlocked, 'Audio-render cutoff did not mute while JS timers were blocked');
  await check("d.graph?.permitted === false && d.graph.players.length === 0 && d.graph.controlSources === 0 && d.graph.pending === 0 && d.peak === 0 && d.playback.narration.length === 0", 'Local expiry did not close output and queues', 6500);
  await click('#unlock', true);
  await check("d.graph?.permitted && d.peak > 0.0001", 'Gesture after expiry did not restore pilot');
  await evaluate('globalThis.pilotContext.suspend()');
  await check("d.graph.context === 'suspended' && !d.graph.permitted && d.graph.players.length === 0", 'Suspension did not revoke audio');
  await evaluate('globalThis.pilotContext.resume()', true);
  await check("d.graph.context === 'running' && !d.graph.permitted && d.peak === 0", 'Resume reopened output without local permission');
  await click('#unlock', true);
  await check("d.graph?.permitted && d.peak > 0.0001", 'Gesture after suspension did not restore pilot');
  await evaluate("Object.defineProperty(document, 'hidden', { configurable:true, value:true }); document.dispatchEvent(new Event('visibilitychange'))");
  await check("!d.graph.permitted && d.graph.players.length === 0 && d.peak === 0", 'Hidden tab did not stop output');
  await evaluate("delete document.hidden");
  await click('#unlock', true);
  await check("d.graph?.permitted", 'Gesture after foreground did not restore pilot');
  await evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide'))");
  await waitFor("globalThis.pilotContext.state === 'closed'", 'Page cleanup did not close AudioContext');

  assert.ok(routes.every(url => url.origin === origin && !url.pathname.startsWith('/api/')), 'Pilot reached game API or a different origin');
  console.log('PASS Chrome real Web Audio samples, SR/EN, loops, gains, ducking, SFX, expiry, suspend, hidden tab and cleanup');
  await verifyAssets();
} finally {
  socket.close();
  await fetch(debuggerUrl + '/json/close/' + target.id).catch(() => {});
}
