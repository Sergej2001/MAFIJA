// Run against an isolated Cinema-profile JAR and a disposable Chrome DevTools profile.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const origin = process.env.CINEMA_ORIGIN ?? 'http://127.0.0.1:18486';
const debuggerUrl = process.env.CINEMA_CHROME_DEBUG ?? 'http://127.0.0.1:18491';
const audioRun = process.env.CINEMA_GAME_AUDIO === '1';
const networkLoss = process.env.CINEMA_AUDIO_LOSS === 'network';
const screenshotDir = process.env.CINEMA_SCREENSHOTS;
if (screenshotDir) await mkdir(screenshotDir, { recursive: true });
const target = await fetch(debuggerUrl + '/json/new?about:blank', { method: 'PUT' }).then(response => response.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
const pending = new Map();
const networkPaths = new Set();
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
  if (message.method === 'Network.requestWillBeSent') {
    networkPaths.add(new URL(message.params.request.url).pathname);
  }
  const call = pending.get(message.id);
  if (!call) return;
  pending.delete(message.id);
  if (message.error) call.reject(Error(message.error.message));
  else call.resolve(message.result);
};

async function evaluate(expression, { gesture = false, promise = false } = {}) {
  const response = await send('Runtime.evaluate', {
    expression, returnByValue: true, userGesture: gesture, awaitPromise: promise,
  });
  assert.ok(!response.exceptionDetails, 'Browser evaluation failed');
  return response.result.value;
}

async function waitState(expected) {
  const deadline = Date.now() + 12000;
  let state;
  while (Date.now() < deadline) {
    state = await evaluate("document.querySelector('#connection')?.dataset.state");
    if (state === expected) return;
    await delay(100);
  }
  assert.equal(state, expected, 'Unexpected browser state');
}

async function api(path, { body, token, cookie, requestOrigin = origin, expected = 200 } = {}) {
  const headers = { Origin: requestOrigin };
  if (token) headers['X-Session-Token'] = token;
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(origin + '/api' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  assert.equal(response.status, expected, path);
  if (path.includes('/cinema')) assert.equal(response.headers.get('cache-control'), 'no-store');
  return response;
}

async function createRoom(nickname, settings = {}) {
  const response = await api('/rooms', {
    body: { nickname, maxPlayers: 4, discussionTime: 60, gameMode: 'CLASSIC', ...settings }, expected: 201,
  });
  return response.json();
}

function cookieHeader(attributes) {
  assert.ok(attributes, 'Missing Set-Cookie');
  assert.match(attributes, /(?:^|;\s*)HttpOnly(?:;|$)/i);
  assert.match(attributes, /(?:^|;\s*)SameSite=Strict(?:;|$)/i);
  assert.match(attributes, /(?:^|;\s*)Path=\/api\/cinema(?:;|$)/i);
  assert.equal(/(?:^|;\s*)Secure(?:;|$)/i.test(attributes), origin.startsWith('https:'));
  return attributes.split(';')[0];
}

async function waitPhase(phase, limit = 2000) {
  const deadline = Date.now() + limit;
  let current;
  while (Date.now() < deadline) {
    current = await evaluate("!document.querySelector('#board').hidden && document.querySelector('#board').dataset.phase");
    if (current === phase) {
      assert.equal(await evaluate('globalThis.snapshotFetchPeak'), 1, 'Snapshot fetches overlap in this document');
      return;
    }
    await delay(80);
  }
  assert.equal(current, phase, 'Unexpected rendered phase');
}

async function connectRoom(host) {
  const room = '/rooms/' + host.room.code;
  const act = async (action, attemptId) => (await api(room + '/cinema', {
    token: host.sessionToken, body: { action, attemptId },
  })).json();
  secrets.push(host.sessionToken);
  await act('ENABLE');
  const { code } = await act('ISSUE');
  secrets.push(code);
  await evaluate(`document.querySelector('#room-code').value = ${JSON.stringify(host.room.code)};
    document.querySelector('#pair-code').value = ${JSON.stringify(code)};
    document.querySelector('#pairing').requestSubmit();`);
  await waitState('waiting');
  const status = await (await api(room + '/cinema', { token: host.sessionToken })).json();
  await act('APPROVE', status.attemptId);
  await waitPhase('WAITING', 5000);
  const { cookies } = await send('Network.getCookies', { urls: [origin + '/api/cinema/snapshot'] });
  const cookie = cookies.find(item => item.name === 'mafija_tv');
  assert.ok(cookie);
  secrets.push(cookie.value);
  return { room, act, cookie: 'mafija_tv=' + cookie.value };
}

function setViewport(width, height) {
  return send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
}

async function capture(filename) {
  if (!screenshotDir) return;
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(join(screenshotDir, filename + '.png'), Buffer.from(data, 'base64'));
}

async function verifyViewport(count, captureScreenshots = true) {
  for (const [width, height] of [[1920,1080], [3840,2160]]) {
    await setViewport(width, height);
    assert.equal(await evaluate("document.querySelectorAll('#roster li').length"), count);
    assert.ok(await evaluate('document.documentElement.scrollWidth === innerWidth && document.documentElement.scrollHeight === innerHeight'));
    assert.ok(await evaluate("parseFloat(getComputedStyle(document.querySelector('#phase')).fontSize) >= innerHeight * .045"));
    if (captureScreenshots) await capture(`lobby-${count}-${height}p`);
  }
  await setViewport(1920, 1080);
}

async function verifyFullscreen(language = 'en') {
  const button = "document.querySelector('#fullscreen')";
  const [enter, exit] = language === 'en' ? ['Full screen', 'Exit full screen'] : ['Ceo ekran', 'Izađi iz celog ekrana'];
  async function waitFullscreen(active, label) {
    const deadline = Date.now() + 2200;
    while (Date.now() < deadline) {
      if (await evaluate(`Boolean(document.fullscreenElement) === ${active} &&
          ${button}.getAttribute('aria-pressed') === '${active}' &&
          ${button}.textContent === ${JSON.stringify(label)}`)) return;
      await delay(50);
    }
    const actual = await evaluate(`({ active: Boolean(document.fullscreenElement),
      pressed: ${button}.getAttribute('aria-pressed'), label: ${button}.textContent,
      error: !document.querySelector('#fullscreen-error').hidden })`);
    assert.deepEqual(actual, { active, pressed: String(active), label, error: false });
  }
  assert.equal(await evaluate(`${button}.textContent`), enter);
  await evaluate(`${button}.click()`, { gesture: true });
  await waitFullscreen(true, exit);
  if (language === 'en') await capture('fullscreen-lobby-en');
  await evaluate(`${button}.click()`, { gesture: true });
  await waitFullscreen(false, enter);
  await setViewport(1920, 1080);
}

async function verifyPublishedLabels(snapshot) {
  async function render(state, language, revision) {
    return evaluate(`(async () => {
      const board = await import('/tv/board.js');
      board.showBoard(${JSON.stringify({ ...snapshot, state, publicRevision: revision })}, '${language}', performance.now());
      return [document.querySelector('#phase').textContent, document.querySelector('#detail').textContent];
    })()`, { promise: true });
  }
  const { state } = snapshot;
  const winners = [
    ['MAFIA', 'Mafia wins', 'Mafija je pobedila'],
    ['TOWN', 'Town wins', 'Grad je pobedio'],
    ['JESTER', 'Jester wins', 'Luda je pobedila'],
    ['SERIAL_KILLER', 'Serial Killer wins', 'Serijski ubica je pobedio'],
    ['EXECUTIONER', 'Executioner wins', 'Dželat je pobedio'],
    ['DRAW', 'The game ends in a draw', 'Nerešen kraj partije'],
  ];
  const outcomes = [
    ['TIE', 'Tied vote', 'Nerešeno glasanje'],
    ['SKIPPED', 'No elimination', 'Bez eliminacije'],
    ['NO_VOTES', 'No valid votes', 'Nema važećih glasova'],
  ];
  let revision = snapshot.publicRevision + 100;
  await evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide'))");
  try {
    await render({
      ...state,
      roster: state.roster.map((player, index) => ({ ...player, nickname: 'W'.repeat(18) + index })),
    }, 'en', revision++);
    await verifyViewport(20, false);
    for (const [language, column] of [['en', 1], ['sr', 2]]) {
      for (const row of winners) {
        const [winner] = row;
        const result = await render({ ...state, phase: 'GAME_OVER', winner }, language, revision++);
        assert.equal(result[0], row[column]);
        if (language === 'sr') await capture('winner-' + winner.toLowerCase());
      }
      for (const count of [4, 6, 12, 16, 20]) {
        const roster = state.roster.slice(0, count).map((player, index) => ({
          ...player, nickname: 'W'.repeat(18) + index,
        }));
        const finalDossiers = roster.map(({ nickname }, index) => ({
          nickname, finalRole: 'SERIAL_KILLER', finalTeam: 'NEUTRAL',
          finalStatus: ['SURVIVED', 'ELIMINATED', 'DEPARTED'][index % 3],
        }));
        await render({ ...state, gameId: 'layout-fixture', phase: 'GAME_OVER', winner: 'SERIAL_KILLER',
          roster, finalDossiers }, language, revision++);
        for (const [width, height] of [[1280, 720], [1920, 1080], [3840, 2160]]) {
          await setViewport(width, height);
          assert.equal(await evaluate("document.querySelectorAll('#roster .member-role').length"), count);
          assert.equal(await evaluate("document.querySelectorAll('#roster .role-thumbnail[src*=\"serial-killer-thumb.webp\"]').length"), count);
          assert.equal(await evaluate("document.querySelectorAll('#roster .member-team, #roster .member-status').length"), 0);
          assert.equal(await evaluate("document.querySelectorAll('#roster [data-life=departed] .departure-mark').length"), Math.floor(count / 3));
          assert.ok(await evaluate(`[...document.querySelectorAll('#roster .dossier')].every(card => {
            const role = card.querySelector('.member-role');
            const name = card.querySelector('.member-name');
            const portrait = card.querySelector('.portrait');
            const crossed = getComputedStyle(portrait, '::after').backgroundImage !== 'none';
            return crossed === (card.dataset.life === 'out') &&
              role.dataset.team === 'NEUTRAL' && getComputedStyle(role).color === 'rgb(102, 63, 120)' &&
              getComputedStyle(name).textAlign === 'center' && getComputedStyle(role).textAlign === 'center' &&
              portrait.getBoundingClientRect().bottom <= name.getBoundingClientRect().top + 1;
          })`), 'Final role alignment, neutral color or elimination mark differs from the snapshot');
          assert.equal(await evaluate("getComputedStyle(document.querySelector('#roster')).gridTemplateColumns.split(' ').length"),
            count <= 6 ? 3 : count <= 12 ? 4 : 5);
          assert.ok(await evaluate(`
            document.documentElement.scrollHeight === innerHeight && document.documentElement.scrollWidth === innerWidth &&
            [...document.querySelectorAll('#roster .dossier')].every(card => {
              const bounds = card.getBoundingClientRect();
              return bounds.top >= 0 && bounds.bottom <= innerHeight && bounds.left >= 0 && bounds.right <= innerWidth;
            })`), `${count} revealed dossiers must fit at ${width} × ${height} in ${language}`);
        }
      }
      await setViewport(1920, 1080);
      const colorFixture = state.roster.slice(0, 3).map(({ nickname }, index) => ({
        nickname, finalRole: ['FRAMER', 'DETECTIVE', 'JESTER'][index],
        finalTeam: ['MAFIA', 'TOWN', 'NEUTRAL'][index], finalStatus: 'SURVIVED',
      }));
      const scoped = { ...state, gameId: 'color-fixture', finalDossiers: colorFixture };
      await render({ ...scoped, phase: 'GAME_OVER', winner: 'DRAW' }, language, revision++);
      assert.deepEqual(await evaluate("[...document.querySelectorAll('#roster .member-role')].map(role => getComputedStyle(role).color)"),
        ['rgb(124, 37, 31)', 'rgb(54, 90, 55)', 'rgb(102, 63, 120)']);
      const morning = { eliminated: [{ nickname: 'Published', role: 'DETECTIVE' }, { nickname: 'Hidden' }], revived: [] };
      await render({ ...scoped, phase: 'DAY_RESULTS', morning }, language, revision++);
      assert.equal(await evaluate("document.querySelectorAll('#detail .role-thumbnail[src*=\"detective-thumb.webp\"]').length"), 1);
      assert.equal(await evaluate("document.querySelectorAll('#detail .role-thumbnail').length"), 1);
      await render({ ...scoped, phase: 'NIGHT', morning }, language, revision++);
      assert.equal(await evaluate("document.querySelectorAll('#roster .member-role').length"), 0);
      assert.equal(await evaluate("document.querySelectorAll('.role-thumbnail').length"), 0);
      for (const row of outcomes) {
        const [outcome] = row;
        const result = await render({ ...state, phase: 'VOTE_RESULTS', ballot: { outcome, eliminated: null } }, language, revision++);
        assert.equal(result[1], row[column]);
        if (language === 'sr') await capture('vote-' + outcome.toLowerCase());
      }
      const result = await render({
        ...state, phase: 'DAY_RESULTS',
        morning: { eliminated: [{ nickname: 'Alex' }], revived: ['Sam'] },
      }, language, revision++);
      assert.match(result[1], language === 'en' ? /Eliminated: AlexRevived: Sam/ : /Eliminisani: AlexOživljeni: Sam/);
      if (language === 'sr') await capture('morning-elimination-and-revival');
    }
  } finally {
    await evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow'))");
  }
}

async function waitFor(predicate, description, limit = 8000) {
  const end = Date.now() + limit;
  while (Date.now() < end) {
    if (await predicate()) return;
    await delay(80);
  }
  assert.fail(description);
}

function prepareAudioTest(room, host, generation) {
  const instanceId = randomUUID();
  let readinessSequence = 0;
  const endpoint = room + '/audio';
  const status = async () => (await api(endpoint, { token: host.sessionToken })).json();
  async function command(action, fields = {}, expected = 200) {
    const scope = await status();
    const response = await api(endpoint, {
      token: host.sessionToken, expected,
      body: { action, contextId: scope.contextId, gameId: scope.gameId, revision: scope.revision, ...fields },
    });
    return expected === 200 ? response.json() : null;
  }
  async function phoneReady() {
    await api(room + '/presence', { token: host.sessionToken, body: {}, expected: 204 });
    await command('READY', { instanceId, readinessSequence: ++readinessSequence });
  }
  const acquirePhone = () => command('ACQUIRE', { instanceId, sequence: 0 });
  const releasePhone = epoch => command('RELEASE', { instanceId, epoch });
  const samples = () => evaluate('globalThis.audioHasSamples?.() ?? false');
  const tvMode = () => evaluate("document.querySelector('#tv-audio-state').dataset.mode");
  const unlock = () => evaluate("document.querySelector('#tv-audio').click()", { gesture: true });
  const select = () => command('SELECT_TV', { playerId: generation });
  async function waitsForTv() {
    await waitFor(async () => await tvMode() === 'playing' && await samples(), 'TV audio did not start');
    assert.equal((await status()).activePlayerId, generation);
  }
  async function phoneStartsAfterTv() {
    await waitFor(async () => {
      await phoneReady();
      const next = await status();
      return next.activePlayerId === null && next.candidateId === host.playerId;
    }, 'No fallback phone became eligible');
    assert.equal(await samples(), false, 'TV graph still produced samples before phone acquisition');
    assert.ok((await acquirePhone()).grant);
  }

  return {
    async lobby() {
      await command('ACCEPT');
      await phoneReady();
      const { grant } = await acquirePhone();
      assert.ok(grant);
      await unlock();
      await waitFor(async () => (await status()).cinema?.ready, 'TV did not become ready');
      assert.equal(await samples(), false, 'TV opened audio before host authority');
      await select();
      await waitFor(async () => (await status()).transferring, 'TV proposal did not start transfer');
      assert.equal(await samples(), false, 'TV played while phone still held its permit');
      await releasePhone(grant.epoch);
      await waitsForTv();
    },
    waitsForTv,
    async night() {
      await waitFor(() => [...networkPaths].some(path => /\/(night|dark)_\d+-sr\.m4a$/.test(path)),
        'Serbian night narration did not load');
      await phoneReady();
      await command('SELECT', { playerId: host.playerId });
      await phoneStartsAfterTv();
      await command('SET_NARRATOR_LANGUAGE', { narratorLanguage: 'en' });
      const previous = await acquirePhone();
      await select();
      await waitFor(async () => (await status()).transferring, 'Return to TV did not start');
      assert.equal(await samples(), false);
      await releasePhone(previous.grant.epoch);
      await waitsForTv();
    },
    async discussion() {
      await waitFor(() => networkPaths.has('/tv/audio/soundtrack/city.m4a')
        && [...networkPaths].some(path => /\/discuss_\d+-en\.m4a$/.test(path)), 'Discussion loop or English narration missing');
      await command('SET_CINEMA_MIX', { mix: { master: 0, music: 40, ambience: 35, effects: 70, narrator: 100 } });
      await waitFor(async () => !await samples(), 'Host master did not mute TV');
      await command('SET_CINEMA_MIX', { mix: { master: 100, music: 40, ambience: 35, effects: 70, narrator: 100 } });
      await waitFor(samples, 'Host master did not unmute TV');
      if (networkLoss) {
        await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
        await waitState('disconnected');
        await phoneStartsAfterTv();
        await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
        await waitPhase('DISCUSSION', 6000);
      } else {
        await evaluate("Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange'))");
        await phoneStartsAfterTv();
        await evaluate('delete document.hidden');
      }
      assert.equal(await samples(), false, 'Foreground without consent gesture reopened sound');
      await send('Page.reload');
      await waitPhase('DISCUSSION', 6000);
      assert.equal(await tvMode(), 'locked');
      assert.equal(await evaluate("document.querySelector('#tv-audio').hidden"), false, 'Restored TV session must show audio unlock');
      assert.equal(await samples(), false, 'Reload reopened sound without permission');
    },
  };
}

async function verifyProjection() {
  const specialists = ['SILENCER','CLEANER','FRAMER','INFORMANT','HYPNOTIST','DOCTOR','DETECTIVE','JOURNALIST',
    'JAILOR','SHERIFF','SERIAL_KILLER','EXECUTIONER','PRIEST','MIMIC','BODYGUARD','MAYOR','JESTER'];
  const host = await createRoom('Cinema Projection', {
    gameMode: 'CUSTOM',
    customRules: {
      mafiaCount: 1, roleStatuses: Object.fromEntries(specialists.map(role => [role, 'OFF'])),
      nightSeconds: 15, votingSeconds: 15, revealRoleOnElimination: false,
      allowDiscussionSkip: true, allowEliminationSkip: true,
    },
  });
  const players = [host];
  for (let index = 1; index < 4; index++) {
    players.push(await (await api('/rooms/' + host.room.code + '/join', { body: { nickname: 'Test Player ' + index } })).json());
  }
  const { room, act, cookie } = await connectRoom(host);
  const snapshot = async () => (await api('/cinema/snapshot', { body: {}, cookie })).json();
  async function assertRenderedTimer() {
    const current = await snapshot();
    const expected = Math.max(0, Math.ceil((Date.parse(current.state.deadline) - Date.parse(current.serverNow)) / 1000));
    const value = await evaluate(`(() => { const timer = document.querySelector('#timer');
      return { hidden: timer.hidden, text: timer.textContent }; })()`);
    assert.equal(value.hidden, false);
    assert.match(value.text, /^\d+ s$/);
    assert.ok(Math.abs(parseInt(value.text, 10) - expected) <= 1);
  }
  const roomState = async () => (await api(room + '/game/session', { token: host.sessionToken })).json();
  const lobby = await snapshot();
  assert.equal((await roomState()).cinemaControllerActive, true);
  await evaluate("Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange'))");
  await delay(5400);
  assert.equal((await roomState()).cinemaControllerActive, false);
  await evaluate("delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))");
  await delay(1250);
  assert.equal((await roomState()).cinemaControllerActive, true);
  const keys = value => Object.keys(value).sort();
  assert.deepEqual(keys(lobby), ['audioSequence','cinemaGeneration','publicRevision','schemaVersion','serverNow','state']);
  assert.deepEqual(keys(lobby.state), ['ballot','capacity','deadline','gameId','mode','morning','phase','roomCode','roster','round','winner']);
  assert.deepEqual(keys(lobby.state.roster[0]), ['alive','departed','host','nickname']);
  await verifyViewport(4);
  await verifyFullscreen();
  assert.equal(await evaluate("document.querySelector('#join-qr').dataset.join"), 'mobile://join-room?roomCode=' + host.room.code);
  assert.ok(await evaluate("document.querySelector('#join-qr').width > 100"));
  await api('/cinema/snapshot', { body: {}, expected: 401 });
  const audio = audioRun ? prepareAudioTest(room, host, lobby.cinemaGeneration) : null;
  if (audio) {
    await api('/cinema/audio', { body: {}, expected: 401 });
    const isolated = await (await api('/cinema/audio', { body: {}, cookie })).json();
    assert.deepEqual(keys(isolated.status),
      ['active','candidate','contextId','draining','gameId','generation','mix','narratorLanguage','proposalId','revision']);
    await audio.lobby();
    assert.equal((await roomState()).cinemaControllerActive, true);
  }

  const game = (path, body, player = host) => api(room + '/game' + path, { token: player.sessionToken, body });
  const start = await (await game('/start', {})).json();
  const gameId = start.gameId;
  await waitPhase('ROLE_REVEAL');
  await capture('game-start');
  if (audio) await audio.waitsForTv();
  await assertRenderedTimer();
  for (const player of players) {
    if ((await (await game('/my-role', undefined, player)).json()).role === 'MAFIOSO') player.mafia = true;
  }
  await api('/cinema/snapshot', { body: {}, cookie, requestOrigin: 'http://127.0.0.1:1', expected: 403 });
  const reveal = await snapshot();
  await game('/ready', { gameId }, host);
  const partial = await snapshot();
  assert.equal(partial.publicRevision, reveal.publicRevision);
  assert.equal(partial.audioSequence, reveal.audioSequence);
  for (const player of players.slice(1)) await game('/ready', { gameId }, player);
  await waitPhase('NIGHT');
  assert.equal(await evaluate("getComputedStyle(document.body).getPropertyValue('--lighting').trim()"), '#343e50');
  await capture('night');
  assert.ok(await evaluate("document.querySelector('#join').hidden"));
  const civil = players.find(player => !player.mafia);
  const nightState = await (await game('/night', undefined, civil)).json();
  const assertPrivateNightDeadline = (state, expectedGameId) => {
    assert.equal(state.gameId, expectedGameId);
    assert.equal(state.round, 1);
    assert.equal(state.mafiaVotingRound, 1);
    assert.equal(state.canAct, true);
    const left = Date.parse(state.deadline) - Date.parse(state.serverTime);
    assert.ok(left > 10_000 && left <= 15_000, 'First private night must initialize a fresh 15-second deadline');
  };
  assertPrivateNightDeadline(nightState, gameId);
  assert.equal((await snapshot()).state.deadline, nightState.deadline);
  await assertRenderedTimer();
  const suspicion = nightState.actions.find(action => action.actionType === 'SUSPICION');
  assert.ok(suspicion, 'Fixture is expected to have a Civil suspicion action');
  const privateTarget = suspicion.availableTargets[0].id;
  const beforeSuspicion = await snapshot();
  await game('/night/action', { gameId, round: 1, mafiaVotingRound: nightState.mafiaVotingRound, actionType: 'SUSPICION', targetId: privateTarget }, civil);
  const afterSuspicion = await snapshot();
  assert.equal(afterSuspicion.publicRevision, beforeSuspicion.publicRevision);
  assert.equal(afterSuspicion.audioSequence, beforeSuspicion.audioSequence);
  assert.deepEqual(afterSuspicion.state, beforeSuspicion.state);
  const acceptedNight = await (await game('/night', undefined, civil)).json();
  assert.equal(acceptedNight.actions.find(action => action.actionType === 'SUSPICION').selectedTargetId, privateTarget);
  if (audio) {
    await audio.night();
  } else {
    await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await waitState('disconnected');
    await capture('disconnected');
    await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await waitPhase('NIGHT');
  }
  await waitPhase('DAY_RESULTS', 19000);
  await assertRenderedTimer();
  await capture('morning');
  for (const player of players) await game('/day/confirm', { gameId, round: 1 }, player);
  await waitPhase('DISCUSSION');
  await assertRenderedTimer();
  await capture('discussion');
  if (audio) await audio.discussion();
  for (const player of players.slice(0, 3)) await game('/day/discussion-skip', { gameId, round: 1, skip: true }, player);
  await waitPhase('VOTING');
  await capture('voting');
  await assertRenderedTimer();
  const mafia = players.find(player => player.mafia);
  const firstVoter = players.find(player => player !== mafia);
  const submitted = await (await game('/day/vote', { gameId, round: 1, skip: false, targetId: mafia.playerId }, firstVoter)).json();
  await evaluate("Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange'))");
  await delay(5400);
  assert.equal((await roomState()).cinemaControllerActive, false);
  const retained = await (await game('/day', undefined, firstVoter)).json();
  assert.equal(retained.deadline, submitted.deadline);
  assert.equal(retained.selectedTargetId, submitted.selectedTargetId);
  assert.equal(retained.voted, true);
  await evaluate("delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))");
  await waitPhase('VOTING', 2200);
  for (const player of players.filter(player => player !== firstVoter)) {
    await game('/day/vote', { gameId, round: 1, skip: player === mafia, targetId: player === mafia ? null : mafia.playerId }, player);
  }
  await waitPhase('VOTE_RESULTS');
  await assertRenderedTimer();
  await capture('vote-elimination');
  const ballotState = (await snapshot()).state;
  assert.equal(Object.hasOwn(ballotState, 'finalDossiers'), false);
  const ballot = ballotState.ballot;
  assert.equal(ballot.outcome, 'ELIMINATED');
  assert.deepEqual(keys(ballot), ['eliminated', 'outcome', 'skipVotes', 'totals']);
  assert.equal(ballot.skipVotes, 1);
  assert.ok(ballot.totals.some(total => total.votes === 3));
  assert.ok(ballot.totals.every(total => keys(total).join(',') === 'nickname,votes'));
  await waitPhase('GAME_OVER', 13500);
  await capture('game-over');
  const final = (await snapshot()).state;
  assert.equal(final.winner, 'TOWN');
  assert.equal(final.finalDossiers.length, players.length);
  assert.ok(final.finalDossiers.every(dossier => keys(dossier).join(',') === 'finalRole,finalStatus,finalTeam,nickname'));
  assert.ok(final.finalDossiers.some(dossier => dossier.finalRole === 'MAFIOSO'
    && dossier.finalTeam === 'MAFIA' && dossier.finalStatus === 'ELIMINATED'));
  assert.equal(await evaluate("document.querySelectorAll('#roster .member-role').length"), players.length);
  await send('Page.reload');
  await waitPhase('GAME_OVER', 6000);
  assert.equal(await evaluate("document.querySelectorAll('#roster .member-role').length"), players.length);
  assert.equal(await evaluate("document.querySelector('#phase').textContent"), 'Town wins');
  await game('/reset', { gameId });
  await waitPhase('WAITING');
  await capture('rematch-lobby');
  assert.equal(Object.hasOwn((await snapshot()).state, 'finalDossiers'), false);
  assert.equal(await evaluate("document.querySelectorAll('#roster .member-role').length"), 0);
  assert.equal((await snapshot()).cinemaGeneration, lobby.cinemaGeneration);
  const rematchId = (await (await game('/start', {})).json()).gameId;
  assert.notEqual(rematchId, gameId);
  await waitPhase('ROLE_REVEAL');
  await send('Page.reload');
  await waitPhase('ROLE_REVEAL', 6000);
  for (const player of players) await game('/ready', { gameId: rematchId }, player);
  const newNight = await (await game('/night', undefined, civil)).json();
  assertPrivateNightDeadline(newNight, rematchId);
  assert.notEqual(newNight.deadline, nightState.deadline);
  await waitPhase('NIGHT', 6000);
  assert.equal((await snapshot()).state.deadline, newNight.deadline);
  await assertRenderedTimer();
  await act('DISABLE');
  await waitState('revoked');
  assert.equal((await roomState()).cinemaControllerActive, false);
  await api('/cinema/snapshot', { body: {}, cookie, expected: 401 });

  const full = await createRoom('Cinema Full Lobby', { maxPlayers: 20, gameMode: 'EXTENDED' });
  for (let index = 1; index < 20; index++) {
    await api('/rooms/' + full.room.code + '/join', { body: { nickname: 'LongPlayerNickname' + index } });
  }
  const fullConnection = await connectRoom(full);
  await verifyViewport(20);
  await evaluate("document.querySelector('#language').click()");
  assert.equal(await evaluate("document.querySelector('#phase').textContent"), 'Novi slučaj');
  await capture('lobby-sr');
  await verifyFullscreen('sr');
  await verifyPublishedLabels(await (await api('/cinema/snapshot', { body: {}, cookie: fullConnection.cookie })).json());
  await fullConnection.act('DISABLE');
  await waitState('revoked');
  console.log('PASS Cinema Controller shared display, timeout and reconnect, private night action, retained vote and manual disable');
  console.log('PASS Cinema Chrome complete real CUSTOM game, live deadlines, reconnect, rematch, revocation, 4/20-player 1080p/4K, fullscreen and both languages');
}

async function verifyStandardGames() {
  for (const gameMode of ['CLASSIC', 'EXTENDED']) {
    const host = await createRoom(`Cinema ${gameMode}`, { gameMode });
    const players = [host];
    for (let index = 1; index < 4; index++) {
      players.push(await (await api(`/rooms/${host.room.code}/join`, { body: { nickname: `Player ${index}` } })).json());
    }
    const { room, act, cookie } = await connectRoom(host);
    const readTv = async () => (await api('/cinema/snapshot', { body: {}, cookie })).json();
    const game = (path, body, player = host) => api(room + '/game' + path, { body, token: player.sessionToken });
    const { gameId } = await (await game('/start', {})).json();
    await waitPhase('ROLE_REVEAL');
    assert.equal((await readTv()).state.mode, gameMode);
    const mafia = [];
    for (const player of players) {
      if ((await (await game('/my-role', undefined, player)).json()).team === 'MAFIA') mafia.push(player);
      await game('/ready', { gameId }, player);
    }
    assert.equal(mafia.length, 1);
    await waitPhase('NIGHT');
    const night = (await readTv()).state;
    assert.ok(night.deadline);
    assert.ok(night.roster.every(player => Object.keys(player).sort().join(',') === 'alive,departed,host,nickname'));
    await waitPhase('DAY_RESULTS', 35000);
    for (const player of players) await game('/day/confirm', { gameId, round: 1 }, player);
    await waitPhase('DISCUSSION');
    for (const player of players.slice(0, 3)) await game('/day/discussion-skip', { gameId, round: 1, skip: true }, player);
    await waitPhase('VOTING');
    for (const player of players) {
      await game('/day/vote', {
        gameId, round: 1, skip: player === mafia[0], targetId: player === mafia[0] ? null : mafia[0].playerId,
      }, player);
    }
    await waitPhase('VOTE_RESULTS');
    assert.equal((await readTv()).state.ballot.outcome, 'ELIMINATED');
    await waitPhase('GAME_OVER', 13500);
    assert.equal((await readTv()).state.winner, 'TOWN');
    await act('DISABLE');
    await waitState('revoked');
    console.log(`PASS complete ${gameMode} Cinema game, privacy, public timer and manual disable`);
  }
}

const secrets = [];
try {
  await send('Network.enable');
  await send('Page.enable');
  await send('Page.bringToFront');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    const originalFetch = globalThis.fetch;
    let activeSnapshots = 0;
    globalThis.snapshotFetchPeak = 0;
    globalThis.fetch = async (...args) => {
      if (String(args[0]) !== '/api/cinema/snapshot') return originalFetch(...args);
      activeSnapshots++;
      globalThis.snapshotFetchPeak = Math.max(globalThis.snapshotFetchPeak, activeSnapshots);
      try { return await originalFetch(...args); } finally { activeSnapshots--; }
    };
  ` });
  if (audioRun) await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    const Original = globalThis.AudioContext;
    globalThis.AudioContext = class extends Original {
      createGain() {
        const gain = super.createGain();
        const connect = gain.connect.bind(gain);
        gain.connect = (destination, ...args) => {
          if (destination !== this.destination) return connect(destination, ...args);
          const meter = this.createAnalyser();
          meter.connect(destination);
          connect(meter);
          const samples = new Float32Array(meter.fftSize);
          globalThis.audioHasSamples = () => {
            if (this.state !== 'running') return false;
            meter.getFloatTimeDomainData(samples);
            return samples.some(value => Math.abs(value) > 0.0001);
          };
          return destination;
        };
        return gain;
      }
    };
  ` });
  await setViewport(1920, 1080);
  await send('Page.navigate', { url: origin + '/tv/' });
  await waitState('ready');
  await capture('pairing-sr');
  await evaluate("document.querySelector('#language').click()");
  assert.equal(await evaluate('document.documentElement.lang'), 'en');

  const host = await createRoom('Cinema Host');
  const other = await createRoom('Other Host');
  secrets.push(host.sessionToken, other.sessionToken);
  const roomCode = host.room.code;
  const room = '/rooms/' + roomCode;
  const hostPath = room + '/cinema';
  const act = async (action, attemptId) => (await api(hostPath, { token: host.sessionToken, body: { action, attemptId } })).json();
  const status = async () => (await api(hostPath, { token: host.sessionToken })).json();
  const enter = async pairingCode => {
    secrets.push(pairingCode);
    await evaluate(`document.querySelector('#room-code').value = ${JSON.stringify(roomCode)};
      document.querySelector('#pair-code').value = ${JSON.stringify(pairingCode)};
      document.querySelector('#pairing').requestSubmit();`);
  };
  const getCookie = async () => {
    const { cookies } = await send('Network.getCookies', { urls: [origin + '/api/cinema/session'] });
    const cookie = cookies.find(item => item.name === 'mafija_tv');
    assert.ok(cookie?.httpOnly && cookie.sameSite === 'Strict' && cookie.path === '/api/cinema');
    secrets.push(cookie.value);
    return 'mafija_tv=' + cookie.value;
  };

  await api(hostPath, { expected: 401 });
  await api(hostPath, { body: { action: 'ENABLE' }, token: other.sessionToken, expected: 401 });
  await act('ENABLE');
  const first = await act('ISSUE');
  const payload = { roomCode, pairingCode: first.code };
  await api('/cinema/pair', { requestOrigin: 'http://127.0.0.1:1', body: payload, expected: 403 });
  await api('/cinema/pair', { body: { ...payload, roomCode: other.room.code }, expected: 404 });
  await enter(first.code === 'AAAAAAAA' ? 'BBBBBBBB' : 'AAAAAAAA');
  await waitState('invalid');
  await enter(first.code);
  await waitState('waiting');
  await capture('pairing-awaiting-approval');
  await getCookie();
  await api('/cinema/pair', { body: payload, expected: 404 });
  await act('DECLINE', (await status()).attemptId);
  await waitState('declined');

  await enter((await act('ISSUE')).code);
  await waitState('waiting');
  const previousCookie = await getCookie();
  await act('APPROVE', (await status()).attemptId);
  await waitState('connected');
  await send('Page.reload');
  await waitState('connected');
  assert.equal(await evaluate('document.documentElement.lang'), 'en');
  const tv = await api('/cinema/session', { body: {}, cookie: previousCookie });
  assert.deepEqual(await tv.json(), { state: 'CONNECTED', roomCode });
  await api('/cinema/session', { body: {}, cookie: previousCookie, requestOrigin: 'http://127.0.0.1:1', expected: 403 });
  await api('/cinema/session', { body: {}, cookie: previousCookie.replace(roomCode, other.room.code), expected: 401 });
  await api(hostPath, { cookie: previousCookie, expected: 401 });
  await api(hostPath, { body: { action: 'DISABLE' }, cookie: previousCookie, expected: 401 });
  await api(room + '/game/session', { cookie: previousCookie, expected: 401 });
  await api(room + '/game/my-role', { cookie: previousCookie, expected: 401 });
  await api(room + '/game/start', { body: {}, cookie: previousCookie, expected: 401 });
  assert.equal((await (await api(room)).json()).players.length, 1);

  const replacement = await act('REPLACE');
  await waitState('revoked');
  await enter(replacement.code);
  await waitState('waiting');
  await act('APPROVE', (await status()).attemptId);
  await waitState('connected');
  const revoked = await api('/cinema/session', { body: {}, cookie: previousCookie, expected: 401 });
  assert.equal(revoked.headers.get('set-cookie'), null, 'A stale tab must not overwrite a replacement cookie');
  await act('DISCONNECT');
  await waitState('revoked');
  await enter((await act('ISSUE')).code);
  await waitState('waiting');
  await act('DISABLE');
  await waitState('revoked');

  const challenge = await act('ENABLE').then(() => act('ISSUE'));
  secrets.push(challenge.code);
  const concurrent = await Promise.all([1, 2].map(() => fetch(origin + '/api/cinema/pair', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ roomCode, pairingCode: challenge.code }),
  })));
  assert.deepEqual(concurrent.map(response => response.status).sort(), [202, 404]);
  const cookie = cookieHeader(concurrent.find(response => response.status === 202).headers.get('set-cookie'));
  secrets.push(cookie.split('=')[1]);
  await act('APPROVE', (await status()).attemptId);
  await api(room + '/leave', { token: host.sessionToken, body: {}, expected: 204 });
  await api('/cinema/session', { body: {}, cookie, expected: 401 });

  for (const path of ['/tv/', '/tv/index.html']) {
    const entry = await fetch(origin + path);
    assert.equal(entry.headers.get('cache-control'), 'no-store');
    const html = await entry.text();
    const [, version] = html.match(/screen\.js\?v=([a-f0-9]{16})/) ?? [];
    assert.ok(version, 'TV entry must reference a versioned JS bundle');
    assert.ok(html.includes(`screen.css?v=${version}`));
    for (const name of ['mafija-mark.png', 'mafija-favicon.png']) {
      assert.ok(html.includes(`./visual/${name}?v=${version}`));
      const asset = await fetch(`${origin}/tv/visual/${name}?v=${version}`);
      assert.equal(asset.status, 200);
      assert.equal(asset.headers.get('content-type'), 'image/png');
    }
    const bundle = await (await fetch(`${origin}/tv/screen.js?v=${version}`)).text();
    assert.ok(bundle.includes(`./audio/room-output.js?v=${version}`));
  }

  if (process.env.CINEMA_STANDARD_ONLY === '1') await verifyStandardGames();
  else await verifyProjection();
  const allowed = new Set(['/tv/', '/tv/board.js', '/tv/investigation.js', '/tv/projection.js', '/tv/qrcode.mjs', '/api/cinema/snapshot', '/tv/screen.css', '/tv/screen.js', '/favicon.ico', '/api/cinema/pair', '/api/cinema/session']);
  allowed.add('/tv/visual/mafija-mark.png');
  allowed.add('/tv/visual/mafija-favicon.png');
  allowed.add('/tv/role-thumbnails.js');
  const { readFile } = await import('node:fs/promises');
  const visualRoles = JSON.parse(await readFile(new URL('../../mobile/assets/visual/index.json', import.meta.url)));
  for (const { slug } of Object.values(visualRoles)) allowed.add(`/tv/visual/roles/${slug}-thumb.webp`);
  for (const path of ['/tv/audio/room-output.js', '/tv/audio/browser-adapter.js', '/tv/audio/public-player.js',
    ...['lease','manager','effects','narration','preferences','scenes','catalog'].map(name => `/tv/shared-audio/${name}.js`)]) allowed.add(path);
  if (audioRun) allowed.add('/api/cinema/audio');
  assert.ok([...networkPaths].every(path => allowed.has(path)
    || (audioRun && /^\/tv\/audio\/(narration|effects|soundtrack)\/[a-z0-9_-]+\.m4a$/.test(path))), 'Unexpected TV browser request');
  if (audioRun) console.log(`PASS real CUSTOM TV audio, shared lease, SR/EN, mix, ${networkLoss ? 'network' : 'hidden-tab'} fallback, foreground/reload silence and isolation`);
  console.log('PASS Cinema Chrome pairing, decline, approval, refresh, replacement, disconnect, disable and isolated API');
} catch (error) {
  // Undisplayed response credentials stay out of failure diagnostics.
  throw Error(error.message, { cause: undefined });
} finally {
  socket.close();
  await fetch(debuggerUrl + '/json/close/' + target.id).catch(() => {});
  if (process.env.CINEMA_SERVER_LOG) {
    const { readFile } = await import('node:fs/promises');
    const log = await readFile(process.env.CINEMA_SERVER_LOG, 'utf8');
    assert.ok(secrets.every(secret => !log.includes(secret)), 'Server log includes a pairing credential');
    console.log('PASS no tested credentials in server log');
  }
}
