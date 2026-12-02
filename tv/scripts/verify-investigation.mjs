import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const origin = process.env.CINEMA_PREVIEW_ORIGIN ?? 'http://127.0.0.1:18605';
const debug = process.env.CINEMA_CHROME_DEBUG ?? 'http://127.0.0.1:18606';
const screenshots = process.env.CINEMA_SCREENSHOTS;
if (screenshots) await mkdir(screenshots, { recursive: true });
const target = await fetch(debug + '/json/new?about:blank', { method: 'PUT' }).then(response => response.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
let id = 0;
const pending = new Map();
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  const call = pending.get(message.id);
  if (!call) return;
  pending.delete(message.id);
  if (message.error) call.reject(Error(message.error.message));
  else call.resolve(message.result);
};
function send(method, params = {}) {
  const requestId = ++id;
  return new Promise((resolve, reject) => {
    pending.set(requestId, { resolve, reject });
    socket.send(JSON.stringify({ id: requestId, method, params }));
  });
}
async function evaluate(expression, userGesture = false) {
  const response = await send('Runtime.evaluate', { expression, returnByValue: true, userGesture });
  assert.ok(!response.exceptionDetails, response.exceptionDetails?.text);
  return response.result.value;
}
const phases = ['WAITING', 'ROLE_REVEAL', 'NIGHT', 'DAY_RESULTS', 'DISCUSSION', 'VOTING', 'VOTE_RESULTS', 'GAME_OVER'];
async function open(phase, players, language, options = {}) {
  const query = new URLSearchParams({ phase, players, language, ...options });
  await send('Page.navigate', { url: origin + '/?' + query });
  const ready = `location.search === ${JSON.stringify('?' + query)} && !document.querySelector('#board')?.hidden
    && document.querySelector('#board')?.dataset.phase === '${phase}'`;
  for (let attempt = 0; attempt < 80; attempt++) {
    if (await evaluate(ready)) return;
    await delay(30);
  }
  assert.fail('Preview did not load: ' + query);
}
async function check(phase, players) {
  const board = await evaluate(`(() => {
    const roster = document.querySelector('#roster');
    const visible = (node) => {
      const box = node.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && box.top >= 0 && box.left >= 0 &&
        box.bottom <= innerHeight + 1 && box.right <= innerWidth + 1;
    };
    const members = [...roster.children];
    const dossiers = [...members, ...document.querySelectorAll('.featured-dossiers .dossier')];
    const phaseCard = document.querySelector('.phase-card').getBoundingClientRect();
    const rosterCard = document.querySelector('.roster-card').getBoundingClientRect();
    return {
      count: members.length,
      sameDossiers: dossiers.every(member => {
        const portrait = member.querySelector('.portrait');
        const name = member.querySelector('.member-name');
        const status = member.querySelector('.member-status');
        if (!portrait || !name || !status || ![portrait, name, status].every(visible)) return false;
        const caption = name.parentElement;
        return members.length > 12 ? caption.offsetLeft >= portrait.offsetLeft + portrait.offsetWidth - 1
          : caption.offsetTop >= portrait.offsetTop + portrait.offsetHeight - 1;
      }),
      caseShare: phaseCard.width / (phaseCard.width + rosterCard.width),
      columns: getComputedStyle(roster).gridTemplateColumns.split(' ').length,
      allVisible: [...members, ...document.querySelectorAll('#detail li'), document.querySelector('.phase-card')].every(visible),
      noScroll: document.documentElement.scrollHeight === innerHeight && document.documentElement.scrollWidth === innerWidth,
      brandVisible: document.querySelector('.brand-mark').getBoundingClientRect().width > 0,
      timer: !document.querySelector('#timer').hidden,
      timerSize: parseFloat(getComputedStyle(document.querySelector('#timer')).fontSize),
      tally: document.querySelectorAll('.tally-row').length,
      overlaps: members.some((member, index) => members.slice(index + 1).some(other => {
        const a = member.getBoundingClientRect(), b = other.getBoundingClientRect();
        return Math.min(a.right,b.right)-Math.max(a.left,b.left)>3 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>3;
      })),
    };
  })()`);
  assert.equal(board.count, players);
  assert.equal(board.columns, players <= 6 ? 3 : players <= 12 ? 4 : 5);
  assert.ok(board.allVisible && board.noScroll && !board.overlaps, JSON.stringify(board));
  assert.equal(board.brandVisible, phase === 'WAITING');
  assert.equal(board.timer, !['WAITING', 'GAME_OVER'].includes(phase));
  assert.ok(board.sameDossiers, 'All dossier variants must show a portrait, name and status');
  if (board.timer) assert.ok(board.timerSize >= 44);
  if (phase === 'DISCUSSION' && players <= 6) {
    assert.ok(board.caseShare >= .48 && board.caseShare <= .52);
  }
  if (phase === 'VOTE_RESULTS') assert.ok(board.tally >= players);
  if (phase === 'VOTING') assert.equal(board.tally, 0);
}
async function setSize(width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
}
async function capture(name) {
  if (!screenshots) return;
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(join(screenshots, name + '.png'), Buffer.from(data, 'base64'));
}
try {
  await send('Page.enable');
  await send('Page.bringToFront');
  let layouts = 0;
  for (const [width, height] of [[1280,720], [1920,1080], [3840,2160]]) {
    await setSize(width, height);
    for (const players of [4, 6, 12, 16, 20]) for (const language of ['sr', 'en']) for (const phase of phases) {
      try {
        await open(phase, players, language);
        await check(phase, players);
      } catch (error) {
        throw new Error(`${phase} / ${players} / ${language} / ${height}p: ${error.message}`);
      }
      layouts++;
    }
  }
  await setSize(1920, 1080);
  for (const phase of phases) {
    await open(phase, 6, 'sr', { names: 'normal' });
    await capture(phase.toLowerCase());
  }
  for (const count of [6, 12, 20]) {
    await open('DISCUSSION', count, 'sr');
    await capture(`discussion-${count}`);
  }
  for (const language of ['sr', 'en']) {
    for (const morning of ['none', 'one', 'multiple', 'revived', 'combined']) {
      await open('DAY_RESULTS', 20, language, { morning });
      await check('DAY_RESULTS', 20);
      const expected = { none: 0, one: 1, multiple: 2, revived: 0, combined: 2 }[morning];
      assert.equal(await evaluate("document.querySelectorAll('.featured-dossiers .dossier').length"), expected);
    }
    for (const ballot of ['ELIMINATED', 'TIE', 'SKIPPED', 'NO_VOTES']) {
      await open('VOTE_RESULTS', 20, language, { ballot });
      await check('VOTE_RESULTS', 20);
      assert.equal(await evaluate("document.querySelectorAll('.featured-dossiers .dossier').length"), Number(ballot === 'ELIMINATED'));
    }
    for (const winner of ['MAFIA', 'TOWN', 'SERIAL_KILLER', 'JESTER', 'EXECUTIONER', 'DRAW']) {
      await open('GAME_OVER', 20, language, { winner });
      await check('GAME_OVER', 20);
      assert.equal(await evaluate("document.querySelector('#board').dataset.winner"), winner);
    }
  }
  await open('NIGHT', 6, 'sr', { timer: 'expired' });
  assert.equal(await evaluate("document.querySelector('#timer').textContent"), '0 s');
  assert.equal(await evaluate("document.querySelector('#roster [data-life=departed] .member-status').textContent"), 'Otišao/la');
  await evaluate("document.querySelector('#fullscreen').click()", true);
  await delay(200);
  assert.equal(await evaluate('Boolean(document.fullscreenElement)'), true);
  await evaluate("document.querySelector('#fullscreen').click()", true);
  await delay(200);
  assert.equal(await evaluate('Boolean(document.fullscreenElement)'), false);
  console.log(`PASS ${layouts} layouts, 30 public event and winner variants, expired night, statuses and fullscreen`);
} finally {
  socket.close();
  await fetch(debug + '/json/close/' + target.id);
}
