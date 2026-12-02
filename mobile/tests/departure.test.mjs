import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

import { departureTranslations } from '../src/i18n/departureTranslations.ts';
import { investigation } from '../src/components/investigation/theme.ts';

import { cancelSessionRequests, trackSessionRequest } from '../src/services/sessionRequests.ts';

async function mockModule(path, dependencies) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const globals = [...Object.keys(dependencies)].join(', ');
  const module = ts.transpileModule(source.replace(/^import\b[\s\S]*?;\n/gm, ''), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React },
    fileName: path,
  }).outputText;
  const key = Symbol.for(path);
  globalThis[key] = dependencies;
  try {
    return await import('data:text/javascript,' + encodeURIComponent(
      `const { ${globals} } = globalThis[Symbol.for(${JSON.stringify(path)})];\n${module}`
    ));
  } finally {
    delete globalThis[key];
  }
}

test('offline departure survives storage reopen and late acknowledgment preserves the new session', async () => {
  const values = new Map();
  const SecureStore = {
    getItemAsync: async key => values.get(key) ?? null,
    setItemAsync: async (key, value) => { values.set(key, value); },
    deleteItemAsync: async key => { values.delete(key); },
  };
  const path = '../src/services/sessionStorage.ts';
  const storage = await mockModule(path, { SecureStore });
  const old = { roomCode: '123456', playerId: 'old', sessionToken: 'old-test-session' };
  const pending = { roomCode: old.roomCode, gameId: 'original-game', sessionToken: old.sessionToken };
  await storage.saveStoredSession(old);
  await Promise.all([storage.enqueueDeparture(pending), storage.enqueueDeparture(pending)]);
  assert.equal(await storage.loadStoredSession(), null);
  assert.deepEqual(await storage.loadDepartures(), [pending]);

  const next = { roomCode: '456123', playerId: 'new', sessionToken: 'new-test-session' };
  await storage.saveStoredSession(next);
  await storage.finishDeparture(pending);
  await storage.finishDeparture(pending);
  assert.deepEqual(await storage.loadStoredSession(), next);
  assert.deepEqual(await storage.loadDepartures(), []);
});

test('only old requests are aborted during a session handoff', () => {
  const first = new AbortController();
  const late = new AbortController();
  const other = new AbortController();
  const release = trackSessionRequest('old', first);
  trackSessionRequest('old', late);
  trackSessionRequest('new', other);
  cancelSessionRequests('old');
  release();
  assert.equal(first.signal.aborted, true);
  assert.equal(late.signal.aborted, true);
  assert.equal(other.signal.aborted, false);
  cancelSessionRequests('new');
});

test('lost response is retried after foregrounding and stale game is terminal', async () => {
  const item = { roomCode: '123456', gameId: 'old-game', sessionToken: 'test-session' };
  let cleanup;
  let onState;
  let sends = 0;
  let accepted = 0;
  let pending = [item];
  class ApiError extends Error {
    constructor(status) {
      super();
      this.status = status;
    }
  }
  const { useDepartureRetry } = await mockModule('../src/hooks/useDepartureRetry.ts', {
    useCallback: callback => callback,
    useRef: current => ({ current }),
    useEffect: effect => { cleanup = effect(); },
    AppState: { currentState: 'active', addEventListener: (_, cb) => {
      onState = cb;
      return { remove() {} };
    } },
    loadDepartures: async () => pending,
    finishDeparture: async finished => {
      assert.deepEqual(finished, item);
      accepted++;
      pending = [];
    },
    ApiError,
    roomService: { leaveGame: async (code, token, game) => {
      assert.deepEqual([code, token, game], [item.roomCode, item.sessionToken, item.gameId]);
      if (++sends === 1) throw new TypeError('simulated loss');
      throw new ApiError(409);
    } },
  });
  const flush = () => new Promise(resolve => setImmediate(resolve));
  try {
    useDepartureRetry();
    await flush();
    assert.equal(sends, 1);
    assert.equal(accepted, 0);
    onState('background');
    onState('active');
    await flush();
    assert.equal(sends, 2);
    assert.equal(accepted, 1);
  } finally {
    cleanup?.();
  }
});

test('both languages explain the consequences and label host changes and departures', () => {
  for (const language of ['sr', 'en']) {
    const labels = departureTranslations[language];
    assert.ok(labels.warning.length > 60);
    assert.notEqual(labels.confirm, labels.cancel);
    assert.ok(labels.departed('Player').includes('Player'));
    assert.ok(labels.newHost('Player').includes('Player'));
    assert.ok(labels.saveError);
  }
});

test('one heartbeat interval follows the foreground session and ignores transient failures', async () => {
  const intervals = new Map();
  const signals = [];
  let onState;
  let cleanup;
  let lost = false;
  let removed = false;
  class Socket { close() {} }
  const { useRoomWebSocket } = await mockModule('../src/hooks/useRoomWebSocket.ts', {
    useRef: current => ({ current }),
    useEffect: effect => { cleanup = effect(); },
    useState: initial => [initial, () => {}],
    AppState: { currentState: 'active', addEventListener: (_, cb) => {
      onState = cb;
      return { remove() { removed = true; } };
    } },
    WS_BASE_URL: 'ws://fixture',
    WS_RECONNECT_DELAY: 1000,
    WebSocket: Socket,
    createRoomRefreshQueue: () => ({ refresh() {}, cancel() {} }),
    setInterval: (fn, period) => {
      assert.equal(intervals.has(period), false);
      intervals.set(period, fn);
      return period;
    },
    clearInterval: period => intervals.delete(period),
    roomService: { sendPresence: async (_, __, signal) => {
      signals.push(signal);
      if (signals.length === 1) throw new TypeError('offline');
      await new Promise(() => {});
    } },
  });
  useRoomWebSocket({ roomCode: '123456', playerId: 'player', sessionToken: 'test' },
    () => {}, () => {}, () => { lost = true; });
  const heartbeat = intervals.get(10000);
  assert.ok(heartbeat);
  assert.equal(signals.length, 1);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(lost, false);
  heartbeat();
  heartbeat();
  assert.equal(signals.length, 2);
  onState('background');
  assert.equal(signals[1].aborted, true);
  heartbeat();
  assert.equal(signals.length, 2);
  onState('active');
  assert.equal(signals.length, 3);
  cleanup();
  assert.equal(signals[2].aborted, true);
  assert.equal(intervals.size, 0);
  assert.equal(removed, true);
});

test('game departure confirmation can be cancelled and redirects home only after handoff', async () => {
  const labels = departureTranslations.en;
  const props = {
    session: { sessionToken: 'test', room: { status: 'IN_PROGRESS', gameId: 'game', players: [] } },
    game: null,
    privateRole: null,
  };
  let count = 0;
  let finish;
  let cursor;
  const values = [];
  const createElement = (type, props, ...children) => ({ type, props, children });
  const { default: GameScreen } = await mockModule('../src/app/game.tsx', {
    useOptionalAudio: () => null,
    usePrivateRolePeek: () => ({ visible: false }),
    React: { createElement },
    useState: initial => {
      const index = cursor++;
      if (!(index in values)) values[index] = typeof initial === 'function' ? initial() : initial;
      return [values[index], value => {
        values[index] = typeof value === 'function' ? value(values[index]) : value;
      }];
    },
    useRef: current => ({ current }),
    useEffect: () => {},
    useRoom: () => ({
      ...props,
      leaveGame: async (gameId, token) => {
        assert.deepEqual([gameId, token], ['game', 'test']);
        count++;
        await new Promise(resolve => { finish = resolve; });
        props.session = null;
      },
    }),
    useLanguage: () => ({ language: 'en', t: {} }),
    departureTranslations,
    gameTranslations: { en: { loading: 'Loading' } },
    Colors: {}, investigation,
    StyleSheet: { create: styles => styles },
    InvestigationScreen: 'InvestigationScreen',
    Stack: { Screen: 'StackScreen' },
    Redirect: 'Redirect',
    View: 'View',
    Text: 'Text',
    ActivityIndicator: 'ActivityIndicator',
    InvestigationButton: 'InvestigationButton',
  });
  function render() {
    cursor = 0;
    return GameScreen();
  }
  function button(node, label) {
    if (node?.type === 'InvestigationButton' && node.props.label === label) return node.props;
    return node?.children?.map(child => button(child, label)).find(Boolean);
  }

  button(render(), labels.leave).onPress();
  button(render(), labels.cancel).onPress();
  assert.ok(button(render(), labels.leave));
  assert.equal(count, 0);
  button(render(), labels.leave).onPress();
  const confirm = button(render(), labels.confirm).onPress;
  confirm();
  confirm();
  assert.equal(button(render(), labels.confirm).disabled, true);
  assert.equal(count, 1);
  finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(render(), { type: 'Redirect', props: { href: '/' }, children: [] });
});
