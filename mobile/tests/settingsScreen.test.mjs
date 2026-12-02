import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

import { createPreferenceStore, preferenceStorage } from '../src/audio/preferences.ts';
import { translations } from '../src/i18n/translations.ts';

let moduleInstance = 0;

async function load(path, dependencies) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const code = ts.transpileModule(source.replace(/^import\b[\s\S]*?;\n/gm, ''), {
    fileName: path,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React },
  }).outputText;
  const key = Symbol.for(path);
  globalThis[key] = dependencies;
  try {
    return await import('data:text/javascript,' + encodeURIComponent(
      `const { ${Object.keys(dependencies).join(', ')} } = globalThis[Symbol.for(${JSON.stringify(path)})];\n${code}\n// fixture ${++moduleInstance}
`,
    ));
  } finally {
    delete globalThis[key];
  }
}

const ui = {
  React: { createElement: (type, props, ...children) => ({ type, props, children }) },
  AppButton: 'AppButton', View: 'View', Text: 'Text', Pressable: 'Pressable',
  SafeAreaView: 'SafeAreaView', StyleSheet: { create: styles => styles }, Colors: {},
};

function nodes(node) {
  if (Array.isArray(node)) return node.flatMap(nodes);
  if (!node || typeof node !== 'object') return [];
  return [node, ...node.children.flatMap(nodes)];
}

const investigationUI = {
  InvestigationButton: 'InvestigationButton', InvestigationIcon: 'InvestigationIcon',
  InvestigationScreen: 'InvestigationScreen', InvestigationNotice: 'InvestigationNotice',
  HelpRouteLinks: 'HelpRouteLinks',
  InvestigationHeader: 'InvestigationHeader', InvestigationLanguageChoices: 'InvestigationLanguageChoices',
  CaseDocument: 'CaseDocument', CaseFolder: 'CaseFolder', DocumentText: 'DocumentText',
  investigation: { color: {}, space: {}, text: {}, border: {}, phase: {}, size: { gameHeader: 72 } }, displayFont: 'monospace',
};

test('all 19 cards retain the same neutral back and localized team-colored fronts', async () => {
  const { investigation } = await import('../src/components/investigation/theme.ts');
  const { gameTranslations } = await import('../src/i18n/gameTranslations.ts');
  const { roleDossiers } = await import('../src/i18n/roleDossiers.ts');
  const catalogue = JSON.parse(await readFile(new URL('../assets/visual/index.json', import.meta.url)));
  const { RoleCard, roleCardFrame } = await load('../src/components/investigation/RoleCard.tsx', {
    ...ui, catalogue, gameTranslations, investigation, Image:'Image', Grain:'Grain',
    displayFont:'monospace', require: asset => asset, roleIllustration: role => `${role}-portrait.webp`,
  });
  const back = nodes(RoleCard({face:'back'}));
  assert.deepEqual(back[0].props.style[0], roleCardFrame);
  assert.equal(roleCardFrame.aspectRatio, 1025 / 1534);
  assert.match(back.find(node => node.type === 'Image').props.source, /mafija-role-card-back\.png$/);
  assert.ok(back.every(node => node.type !== 'Text'));
  const ink = {MAFIA:investigation.team.mafia, TOWN:investigation.team.town, NEUTRAL:investigation.team.neutral};
  for (const language of ['sr', 'en']) {
    for (const [index, role] of Object.keys(catalogue).entries()) {
      const { team } = roleDossiers[role];
      const front = nodes(RoleCard({face:'front', role, team, language}));
      const copy = gameTranslations[language];
      assert.deepEqual(front[0].props.style[0], back[0].props.style[0]);
      assert.deepEqual(front.filter(node => node.type === 'Text').map(node => node.children.join('')),
        [`${copy.roleDossier} ${String(index + 1).padStart(2, '0')}`, copy.roles[role].name, copy.teams[team]]);
      assert.equal(front.find(node => node.props?.accessibilityRole === 'header').props.style.at(-1).color, ink[team]);
      assert.equal(front.find(node => node.type === 'Image').props.source, `${role}-portrait.webp`);
    }
  }
});

function mockBrowserGlobals(t, globals) {
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else delete globalThis[name];
    });
  }
}

test('private flip preserves the role-card ratio at responsive sizes and settles without replay on iOS', async t => {
  mockBrowserGlobals(t, { window: {}, document: { hidden: true } });
  const { investigation } = await import('../src/components/investigation/theme.ts');
  const { gameTranslations } = await import('../src/i18n/gameTranslations.ts');
  const hooks = [];
  let next = 0;
  let animated;
  let calls = 0;
  let cancelled = 0;
  let reducedListener;
  let appStateListener;
  let height = 844;
  const useRef = value => (hooks[next] ??= {current:value}, hooks[next++]);
  const changes = [];
  const useEffect = (effect, dependencies) => {
    const index = next++;
    if (hooks[index]?.dependencies.length === dependencies.length
      && dependencies.every((value, i) => Object.is(value, hooks[index].dependencies[i]))) return;
    changes.push(() => {
      hooks[index]?.cleanup?.();
      hooks[index] = {dependencies, cleanup:effect()};
    });
  };
  const { RoleRevealFlip } = await load('../src/components/investigation/RoleRevealFlip.tsx', {
    ...ui, investigation, gameTranslations, Platform:{OS:'ios'}, useWindowDimensions: () => ({height}),
    AccessibilityInfo:{isReduceMotionEnabled: async () => false,
      addEventListener: (_, listener) => {reducedListener=listener;return {remove(){}};}},
    AppState:{currentState:'active', addEventListener: (_, listener) => {appStateListener=listener;return {remove(){}};}},
    useEffect, useRef, useCallback: callback => useRef(callback).current,
    useState: value => { const state = useRef(value); return [state.current, newValue => {state.current=newValue;}]; },
    useSharedValue: value => (hooks[next] ??= {set() {}, get: () => value}, hooks[next++]), useAnimatedStyle: () => ({}),
    withTiming: (value, options, complete) => { animated={value, options, complete}; return value; },
    cancelAnimation: () => {cancelled++;}, Easing:{inOut: value => value, cubic:1}, ReduceMotion:{Never:'never'},
    scheduleOnRN: callback => callback(), Animated:{View:'AnimatedView'}, RoleCard:'RoleCard',
    roleCardFrame:{}, InvestigationButton:'InvestigationButton',
  });
  const props = {
    role:'DETECTIVE',team:'TOWN',language:'en',opened:false,motionAvailable:true,
    onOpen: () => {calls++; props.opened=true;},
    documentBody:() => ({type:'PrivateDocument',props:{},children:[]}),
  };
  const render = () => {
    next = 0;
    const result = nodes(RoleRevealFlip(props));
    changes.splice(0).forEach(update => update());
    return result;
  };
  const button = (tree, label) => tree.find(node => node.type === 'InvestigationButton' && node.props.label === label);
  const has = (tree,type) => tree.some(node => node.type === type);
  const closed = render();
  assert.deepEqual(closed.filter(node=>node.type==='RoleCard').map(node=>node.props), [{face:'back',maxWidth:284}]);
  assert.ok(!has(closed,'PrivateDocument'));
  height=568;
  assert.deepEqual(render().filter(node=>node.type==='RoleCard').map(node=>node.props), [{face:'back',maxWidth:172}]);
  await Promise.resolve();
  button(render(),'Reveal role').props.onPress();
  assert.equal(animated.options.duration,1100);
  const opening = render();
  assert.ok(!has(opening,'PrivateDocument'));
  button(opening,'Reveal now').props.onPress();
  assert.ok(has(render(),'PrivateDocument'));
  assert.equal(calls,1);
  animated.complete(true);
  assert.equal(cancelled,1);

  function reset(opened = false) {
    for (const hook of hooks) hook.cleanup?.();
    hooks.length=0;
    props.opened=opened;
    props.motionAvailable=true;
    animated=undefined;
    return render();
  }
  assert.ok(has(reset(true),'PrivateDocument'));
  for (const interrupt of [
    () => appStateListener('background'),
    () => { props.motionAvailable=false; },
    () => reducedListener(true),
  ]) {
    reset();
    await Promise.resolve();
    button(render(),'Reveal role').props.onPress();
    assert.ok(animated);
    interrupt();
    render();
    assert.ok(has(render(),'PrivateDocument'));
  }
  reset();
  await Promise.resolve();
  reducedListener(true);
  button(render(),'Reveal role').props.onPress();
  assert.equal(animated,undefined);
  assert.ok(has(render(),'PrivateDocument'));
  assert.equal(calls,5);
});

test('role peek requires a hold and discards gestures on Android with a native window shim', async t => {
  mockBrowserGlobals(t, { window: {}, document: { hidden: true } });
  const { gameTranslations } = await import('../src/i18n/gameTranslations.ts');
  const { investigation } = await import('../src/components/investigation/theme.ts');
  const hooks = [];
  const subscriptions = new Map();
  const spoken = [];
  let cursor = 0;
  let blurRoute;
  const appState = { currentState:'active', addEventListener: (event, handler) => {
    subscriptions.set(event,handler);
    return { remove: () => subscriptions.delete(event) };
  } };
  function useRef(current) {
    const slot = cursor++;
    return hooks[slot] ??= { current };
  }
  function useMemo(factory, deps) {
    const slot = useRef(null);
    if (!slot.current || deps.some((dep,index) => dep !== slot.current.deps[index])) {
      slot.current = { deps, value:factory() };
    }
    return slot.current.value;
  }
  const effect = callback => {
    const slot = useRef(null);
    if (!slot.current) slot.current = callback();
  };
  const { usePrivateRolePeek, PrivateRolePeekTrigger } = await load('../src/components/investigation/PrivateRolePeek.tsx', {
    ...ui, investigation, gameTranslations, displayFont:'monospace', Pressable:'Pressable', RoleCard:'RoleCard', Platform:{OS:'android'},
    AppState:appState, AccessibilityInfo:{ announceForAccessibility: label => spoken.push(label) },
    FlipInYRight:{ duration: () => ({ reduceMotion: () => 'turn' }) }, ReduceMotion:{ System:'system' },
    useFocusEffect: callback => effect(() => { blurRoute = callback(); }),
    useEffect:effect, useRef, useMemo, useCallback: callback => callback,
    useState: value => { const slot=useRef(value); return [slot.current,next => { slot.current=next; }]; },
  });
  const render = (scope = 'room/game/night/DETECTIVE') => {
    cursor=0;
    return usePrivateRolePeek(scope);
  };
  const trigger = peek => PrivateRolePeekTrigger({ language:'sr', spokenRole:'Detektiv. Sposobnost. Uslov pobede.', peek });
  let gesture = trigger(render()).props;
  assert.equal(gesture.accessibilityLabel,'Moja uloga');
  assert.equal(gesture.delayLongPress,200);
  assert.equal(gesture.onPress,undefined);
  for (let tap=0;tap<3;tap++) {
    gesture.onPressIn();
    gesture.onPressOut();
  }
  gesture.onLongPress();
  assert.equal(render().visible,false);
  gesture.onPressIn();
  gesture.onLongPress();
  assert.equal(render().visible,true);
  gesture.onTouchCancel();
  assert.equal(render().visible,false);
  gesture.onPressIn();
  gesture.onLongPress();
  gesture.onPressOut();
  assert.equal(render().visible,false);
  for (const next of [null, 'room/game/voting/DETECTIVE','room/game/night/MAFIOSO','room/rematch/night/JESTER']) {
    const peek = render();
    gesture = trigger(peek).props;
    gesture.onPressIn();
    gesture.onLongPress();
    assert.equal(render().visible,true);
    assert.equal(render(next).visible,false);
    gesture.onLongPress();
    assert.equal(render().visible,false);
  }
  gesture = trigger(render()).props;
  gesture.onAccessibilityAction({nativeEvent:{actionName:'activate'}});
  assert.deepEqual(spoken,['Detektiv. Sposobnost. Uslov pobede.']);
  assert.equal(render().visible,false);
  for (const interrupt of [() => subscriptions.get('change')('background'), subscriptions.get('blur'), blurRoute]) {
    gesture.onPressIn();
    gesture.onLongPress();
    assert.equal(render().visible,true);
    interrupt();
    gesture.onLongPress();
    assert.equal(render().visible,false);
  }
  for (const slot of hooks) {
    if (typeof slot.current === 'function') slot.current();
  }
  assert.equal(subscriptions.size,0);
});

test('role peek uses only AppState on iOS and removes only the browser listeners it installed on web', async t => {
  const react = {
    ...ui, displayFont:'monospace', useMemo: factory => factory(), useState: value => [value, () => {}],
    useRef: current => ({current}), useCallback: callback => callback, useFocusEffect: () => {},
    FlipInYRight: {duration: () => ({reduceMotion: () => 'turn'})}, ReduceMotion: {System:'system'},
    investigation: (await import('../src/components/investigation/theme.ts')).investigation,
  };
  mockBrowserGlobals(t, { window:{}, document:undefined });
  let dispose;
  const subscriptions = new Map();
  const AppState = {addEventListener: (event, callback) => {
    subscriptions.set(event, callback);
    return { remove: () => subscriptions.delete(event) };
  }};
  const ios = await load('../src/components/investigation/PrivateRolePeek.tsx', {
    ...react, Platform:{OS:'ios'}, AppState, useEffect: effect => { dispose = effect(); },
  });
  ios.usePrivateRolePeek('scope');
  assert.deepEqual([...subscriptions.keys()], ['change']);
  dispose();
  assert.equal(subscriptions.size,0);

  const web = await load('../src/components/investigation/PrivateRolePeek.tsx', {
    ...react, Platform:{OS:'web'},
    AppState:{addEventListener: () => assert.fail('unexpected native subscription')},
    useEffect: effect => { dispose = effect(); },
  });
  web.usePrivateRolePeek('scope');
  dispose();
  assert.equal(subscriptions.size,0);

  const browserTarget = {
    addEventListener: (name, callback) => subscriptions.set(name,callback),
    removeEventListener: (name, callback) => {
      assert.equal(subscriptions.get(name),callback);
      subscriptions.delete(name);
    },
  };
  Object.defineProperty(globalThis,'window',{value:browserTarget});
  Object.defineProperty(globalThis,'document',{value:browserTarget});
  web.usePrivateRolePeek('scope');
  assert.deepEqual([...subscriptions.keys()], ['blur','pagehide','offline','visibilitychange']);
  dispose();
  assert.equal(subscriptions.size,0);
});

test('compact role peek includes the full localized ability and victory text without a scroll container', async () => {
  const { investigation } = await import('../src/components/investigation/theme.ts');
  const { helpCopy } = await import('../src/i18n/helpTranslations.ts');
  const { gameTranslations } = await import('../src/i18n/gameTranslations.ts');
  const { roleDossiers } = await import('../src/i18n/roleDossiers.ts');
  const { PrivateRolePeekPreview } = await load('../src/components/investigation/PrivateRolePeek.tsx', {
    ...ui, investigation, gameTranslations, helpCopy, Image:'Image', Grain:'Grain', displayFont:'monospace',
    roleIllustration:(role, kind) => `${role}-${kind}.webp`,
    Animated:{View:'AnimatedView'}, useWindowDimensions: () => ({width:320,height:568}),
    useSafeAreaInsets: () => ({top:24,bottom:0,left:0,right:0}),
    FlipInYRight:{duration: () => ({reduceMotion: () => 'turn'})}, ReduceMotion:{System:'system'},
  });
  for (const language of ['sr','en']) {
    for (const [role,dossier] of Object.entries(roleDossiers)) {
      const team = dossier.team;
      const victory = dossier[language].victory ?? (team === 'MAFIA' ? helpCopy[language].mafiaWin : helpCopy[language].townWin);
      const view = nodes(PrivateRolePeekPreview({role,team,language,victory,details:['Private detail']}));
      const image = view.find(node => node.type === 'Image');
      const lines = view.filter(node => node.type === 'Text').map(node => node.children.join(''));
      assert.equal(view[0].props.pointerEvents,'none');
      assert.equal(image.props.source,`${role}-thumb.webp`);
      assert.equal(image.props.resizeMode,'cover');
      assert.ok(lines.includes(gameTranslations[language].roles[role].description));
      assert.ok(lines.includes(victory));
      assert.ok(lines.includes('Private detail'));
      assert.equal(view.some(node => node.type === 'ScrollView' || node.props.numberOfLines !== undefined),false);
    }
  }
});

test('home keeps real navigation, reports the configured version and gates room actions during restore', async () => {
  const navigated = [];
  let restoring = false;
  const { default: Home } = await load('../src/app/index.tsx', {
    ...ui, ...investigationUI, Constants: { expoConfig: { version: '3.2.1' } },
    Image: 'Image', require: asset => asset,
    useRouter: () => ({ push: route => navigated.push(route) }),
    useLanguage: () => ({ t: translations.sr }), useRoom: () => ({ restoring }),
  });
  const home = nodes(Home());
  const buttons = home.filter(node => node.type === 'InvestigationButton');
  assert.deepEqual(buttons.map(node => node.props.label), ['Podešavanja', 'Kreiraj sobu', 'Pridruži se sobi']);
  buttons.forEach(node => node.props.onPress());
  assert.deepEqual(navigated, ['/settings', '/create-room', '/join-room']);
  assert.ok(home.some(node => node.children.includes('3.2.1')));
  assert.ok(home.some(node => node.type === 'HelpRouteLinks'));
  assert.ok(home.some(node => node.type === 'Image'
    && node.props.source.endsWith('/mafija-mark.png') && node.props['aria-hidden']));
  restoring = true;
  assert.equal(nodes(Home()).find(n => n.props?.label === 'Kreiraj sobu').props.disabled, true);
});

test('the settings screen shares the language picker and keeps only personal controls', async () => {
  let language = 'sr';
  const { default: Settings } = await load('../src/app/settings.tsx', {
    ...ui, ...investigationUI, AudioPreferenceControls: 'AudioPreferenceControls',
    AUDIO_PILOT_ENABLED: false, useRouter: () => ({}),
    useLanguage: () => ({ language, t: translations[language], setLanguage: value => { language = value; } }),
  });
  const initial = nodes(Settings());
  const choice = initial.find(node => node.type === 'InvestigationLanguageChoices');
  assert.equal(choice.props.language, 'sr');
  choice.props.change('en');
  const english = nodes(Settings());
  assert.equal(english.find(n => n.type === 'InvestigationHeader').props.title, 'Settings');
  assert.equal(english.find(n => n.type === 'InvestigationLanguageChoices').props.locale, 'en');
  assert.equal(english.find(n => n.type === 'AudioPreferenceControls').props.appearance, 'investigation');
  assert.equal(english.some(n => n.props?.label === translations.en.settings.audioPilot), false);
  assert.ok(english.some(node => node.type === 'HelpRouteLinks'));
});

test('stored language is validated and the last selection wins across overlapping writes', async () => {
  const { languagePreference } = await import('../src/i18n/languagePreference.ts');
  let saved = 'invalid';
  const storage = { getItem: async () => saved, setItem: async (_, language) => { saved = language; } };
  const preference = languagePreference(storage);
  assert.equal(await preference.read(), null);
  await Promise.all([preference.save('en'), preference.save('sr'), preference.save('en')]);
  assert.equal(await languagePreference(storage).read(), 'en');
  const failing = languagePreference({ getItem: async () => { throw Error(); }, setItem: async () => { throw Error(); } });
  assert.equal(await failing.read(), null);
  await failing.save('en');
});

test('shared audio controls persist independent category values and vibration across reopening', async () => {
  const { AUDIO_CATEGORIES, defaults } = await import('../src/audio/preferences.ts');
  let saved = null;
  const storage = preferenceStorage({ getItem: async () => saved, setItem: async (_, value) => { saved = value; } });
  let store = createPreferenceStore(storage);
  await store.load();
  const { AudioPreferenceControls } = await load('../src/components/ui/AudioPreferenceControls.tsx', {
    ...ui, Slider: 'Slider', Switch: 'Switch', AUDIO_CATEGORIES, defaults,
    useAudio: () => ({ ...store.getSnapshot(), update: store.update }),
    useLanguage: () => ({ t: translations.en }),
  });
  const controls = nodes(AudioPreferenceControls());
  assert.equal(controls.filter(n => n.type === 'Slider').length, 4);
  controls.find(n => n.type === 'Slider' && n.props.accessibilityLabel === 'Music · Volume').props.onValueChange(.62);
  controls.find(n => n.type === 'Switch' && n.props.accessibilityLabel === 'Sound effects').props.onValueChange(false);
  controls.find(n => n.type === 'Switch' && n.props.accessibilityLabel === 'Vibration').props.onValueChange(false);
  store = createPreferenceStore(storage);
  await store.load();
  assert.deepEqual(store.getSnapshot().preferences, {
    ...defaults(), MUSIC: { enabled: true, volume: .62 },
    SOUND_EFFECTS: { enabled: false, volume: .7 }, vibration: false,
  });
});

test('home music keeps its running effect across Settings and stops outside the two routes', async () => {
  let path = '/';
  let deps;
  let cleanup;
  const calls = [];
  const manager = { play: (_, key) => calls.push(key), stop: () => calls.push('stop') };
  const { useHomeMusic } = await load('../src/audio/useHomeMusic.ts', {
    usePathname: () => path,
    useRoom: () => ({ restoring: false, session: null }),
    useAudio: () => ({ manager, ready: true, preferences: { MUSIC: { enabled: true } } }),
    useEffect(effect, next) {
      if (deps?.every((value, index) => value === next[index])) return;
      cleanup?.();
      deps = next;
      cleanup = effect();
    },
    AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) },
  });
  useHomeMusic();
  path = '/settings';
  useHomeMusic();
  path = '/';
  useHomeMusic();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(calls, ['home']);
  path = '/create-room';
  useHomeMusic();
  assert.deepEqual(calls, ['home', 'stop']);
});

test('personal audio remains available without a shared audio snapshot and can open in every room phase', async () => {
  let open = false;
  let phase = 'WAITING';
  let language = 'sr';
  const room = { id:'room', players:[] };
  const { RoomAudioPanel } = await load('../src/audio/RoomAudioPanel.tsx', {
    ...ui, ...investigationUI, Switch:'Switch', AudioPreferenceControls:'AudioPreferenceControls',
    useState: () => [open, change => { open = change(open); }],
    useLanguage: () => ({ language }),
    useRoom: () => ({ session:{ room, playerId:'guest' }, game:{ phase } }),
    useAudio: () => assert.fail('personal toggle must not use shared settings or issue commands'),
  });
  for (const next of ['WAITING','ROLE_REVEAL','NIGHT','DAY_RESULTS','DISCUSSION','VOTING','VOTE_RESULTS','GAME_OVER']) {
    phase = next;
    let toggle = nodes(RoomAudioPanel()).find(node => node.type === 'Pressable');
    assert.equal(toggle.children[0].children[0], 'Lični zvuk i vibracije');
    assert.equal(toggle.props.accessibilityState.expanded, false);
    toggle.props.onPress();
    assert.ok(nodes(RoomAudioPanel()).some(node => node.type === 'AudioPreferenceControls'));
    toggle = nodes(RoomAudioPanel()).find(node => node.type === 'Pressable');
    assert.equal(toggle.props.accessibilityState.expanded, true);
    toggle.props.onPress();
    assert.equal(nodes(RoomAudioPanel()).some(node => node.type === 'AudioPreferenceControls'), false);
  }
  language = 'en';
  assert.equal(nodes(RoomAudioPanel()).find(node => node.type === 'Pressable').children[0].children[0],
    'Personal sound and vibration');
});

test('reset while in a room only restores local audio and a disabled slider labels stored volume', async () => {
  const { AUDIO_CATEGORIES, defaults } = await import('../src/audio/preferences.ts');
  const store = createPreferenceStore(preferenceStorage({ getItem: async () => null, setItem: async () => {} }));
  await store.load();
  store.update(current => ({ ...current, MUSIC:{enabled:false,volume:0}, vibration:false }));
  const room = { language:'sr', consent:true, activePlayerId:'host', options:{night:15} };
  const appLocale = 'en';
  const { AudioPreferenceControls } = await load('../src/components/ui/AudioPreferenceControls.tsx', {
    ...ui, Slider:'Slider', Switch:'Switch', AUDIO_CATEGORIES, defaults,
    useAudio: () => ({ ...store.getSnapshot(), update:store.update,
      roomAudio:{ status:room, send:() => assert.fail('local controls must not send a room command') } }),
    useLanguage: () => ({ t:translations[appLocale], setLanguage:() => assert.fail('local reset must not change language') }),
  });
  const controls = nodes(AudioPreferenceControls());
  const slider = controls.find(node => node.props?.accessibilityLabel === 'Music · Saved volume');
  assert.equal(slider.props.value, 0);
  slider.props.onValueChange(1);
  assert.deepEqual(store.getSnapshot().preferences.MUSIC, {enabled:false,volume:1});
  controls.find(node => node.props?.title === 'Reset audio settings').props.onPress();
  assert.deepEqual(store.getSnapshot().preferences, defaults());
  assert.deepEqual(room, { language:'sr', consent:true, activePlayerId:'host', options:{night:15} });
});

test('folding local controls leaves the phase view and its selection key intact as server phases advance', async () => {
  const { investigationLobby } = await import('../src/i18n/investigationLobby.ts');
  const { helpCopy } = await import('../src/i18n/helpTranslations.ts');
  const { roleDossiers } = await import('../src/i18n/roleDossiers.ts');
  const { gameTranslations } = await import('../src/i18n/gameTranslations.ts');

  const phaseViews = { ROLE_REVEAL:'DayTimer', NIGHT:'NightActionView', DAY_RESULTS:'DayResultsView',
    DISCUSSION:'DiscussionView', VOTING:'VotingView', VOTE_RESULTS:'VoteResultsView', GAME_OVER:'GameOverView' };
  const room = { id:'room', code:'123456', gameId:'game', status:'IN_PROGRESS', players:[] };
  const game = { gameId:'game', round:1, phase:'ROLE_REVEAL', totalPlayerCount:4, readyPlayerCount:1 };
  const privateRole = { gameId:'game', role:'CIVILIAN', team:'TOWN', ready:true, mafiaTeammateIds:[] };
  let connectionError = false;
  let held = false;
  const useRoom = () => ({ session:{room,playerId:'human',sessionToken:'test'}, game, privateRole, connectionError });
  const state = [null, 'room', undefined, 'ALL'];
  let cursor = 0;
  const { RoomControls } = await load('../src/components/investigation/RoomControls.tsx', {
    ...ui, ...investigationUI, React:{...ui.React, Fragment:'Fragment'},
    Image:'Image', require: asset => asset, isCinemaHost: () => false,
    InvestigationDialog:'InvestigationDialog', InvestigationHeaderActions:'InvestigationHeaderActions',
    AudioPreferenceControls:'AudioPreferenceControls', InvestigationRoomAudio:'InvestigationRoomAudio',
    useState: () => { const index = cursor++; return [state[index], value => { state[index] = value; }]; },
    useRoom, useOptionalAudio: () => null, investigationLobby,
    useLanguage: () => ({ language:'en', t:translations.en }),
  });
  const renderControls = () => { cursor = 0; return nodes(RoomControls({})); };
  const { default: GameScreen } = await load('../src/app/game.tsx', {
    ...ui, ...investigationUI, React:{...ui.React, Fragment:'Fragment'}, useRoom, useOptionalAudio: () => null,
    useLanguage: () => ({language:'en',t:translations.en}),
    useState:value => [typeof value === 'function' ? value() : value, () => {}],
    useRef:current => ({current}), useEffect: () => {},
    departureTranslations:{en:{}}, gameTranslations, helpCopy, roleDossiers,
    usePrivateRolePeek: scope => ({ visible: Boolean(scope && held) }),
    PrivateRolePeekPreview:'PrivateRolePeekPreview', PrivateRolePeekTrigger:'PrivateRolePeekTrigger',
    EvidenceStamp:'EvidenceStamp', InvestigationNotice:'InvestigationNotice',
    nightTranslations:{en:{revivalSuccess:'Private result arrived'}}, dayTranslations:{en:{}},
    currentLifecycleNotice: () => game.phase === 'DAY_RESULTS' ? {revivedSomeone:true} : null,
    Stack:{Screen:'Screen'}, RoomControls:'RoomControls', CinemaHostPanel:'CinemaHostPanel',
    ...Object.fromEntries(Object.values(phaseViews).map(name => [name,name])),
  });

  function openPanel(render, panel) {
    render().find(node => node.type === 'InvestigationHeader').props.action.props.onPress();
    render().find(node => node.type === 'InvestigationHeaderActions').props[panel].onPress();
  }

  function toggle() {
    const rendered = renderControls();
    if (state[0]) rendered.find(node => node.type === 'InvestigationDialog').props.onDismiss();
    else {
      openPanel(renderControls,'audio');
      renderControls().find(node => node.props?.label === 'Personal audio').props.onPress();
    }
  }
  for (const [phase, component] of Object.entries(phaseViews)) {
    game.phase = phase;
    const before = nodes(GameScreen());
    const header = before.find(node => node.type === 'RoomControls');
    const active = phase !== 'ROLE_REVEAL' && phase !== 'GAME_OVER';
    assert.equal(header.props.inGame,true);
    assert.equal(Boolean(header.props.roleCard), active);
    const phaseView = before.find(node => node.type === component);
    assert.ok(phaseView);
    toggle();
    const after = nodes(GameScreen());
    assert.deepEqual(after.find(node => node.type === component).props, phaseView.props);
    assert.ok(after.some(node => node.type === 'Text' && node.children.includes('Private result arrived')) === (phase === 'DAY_RESULTS'));
    assert.ok(renderControls().some(node => node.type === 'AudioPreferenceControls'));
    toggle();
    assert.deepEqual(nodes(GameScreen()).find(node => node.type === component).props, phaseView.props);
    held = true;
    const reviewing = GameScreen();
    assert.equal(Boolean(reviewing.props.overlay), active);
    assert.deepEqual(nodes(reviewing).find(node => node.type === component).props, phaseView.props);
    held = false;
  }
  game.phase = 'NIGHT';
  held = true;
  assert.equal(GameScreen().props.overlay.props.role,'CIVILIAN');
  Object.assign(privateRole,{role:'MAFIOSO',team:'MAFIA'});
  assert.equal(GameScreen().props.overlay.props.role,'MAFIOSO');
  connectionError = true;
  assert.equal(GameScreen().props.overlay,undefined);
  connectionError = false;
  held = false;
  const { RoomControls: HelpControls } = await load('../src/components/investigation/RoomControls.tsx', {
    ...ui, ...investigationUI, React:{...ui.React, Fragment:'Fragment'},
    Image:'Image', require: asset => asset, isCinemaHost: () => false,
    InvestigationDialog:'InvestigationDialog', InvestigationHeaderActions:'InvestigationHeaderActions',
    HelpLinks:'HelpLinks', Guide:'Guide', RoleArchive:'RoleArchive', RoleDetails:'RoleDetails',
    AudioPreferenceControls:'AudioPreferenceControls', helpCopy, investigationLobby, useRoom,
    useOptionalAudio: () => ({ roomAudio:{ status:null, send:() => assert.fail('help changed audio') } }),
    useState: () => { const index = cursor++; return [state[index], value => { state[index] = value; }]; },
    useLanguage: () => ({language:'en', t:translations.en}),
  });
  const helpUI = () => { cursor = 0; return nodes(HelpControls({})); };
  const back = () => helpUI().find(node => node.type === 'InvestigationDialog').props.onDismiss();
  game.phase = 'NIGHT';
  const privatePhase = nodes(GameScreen()).find(node => node.type === 'NightActionView');
  openPanel(helpUI,'settings');
  helpUI().find(node => node.type === 'HelpLinks').props.onOpen('archive');
  const archive = helpUI().find(node => node.type === 'RoleArchive');
  archive.props.onFilter('TOWN');
  archive.props.onRole('DETECTIVE');
  assert.equal(helpUI().find(node => node.type === 'RoleDetails').props.role, 'DETECTIVE');
  back();
  assert.equal(helpUI().find(node => node.type === 'RoleArchive').props.filter, 'TOWN');
  back();
  helpUI().find(node => node.type === 'HelpLinks').props.onOpen('guide');
  assert.ok(helpUI().some(node => node.type === 'Guide'));
  assert.deepEqual(nodes(GameScreen()).find(node => node.type === 'NightActionView').props, privatePhase.props);
  game.phase = 'VOTING';
  assert.ok(nodes(GameScreen()).some(node => node.type === 'VotingView'));
  back();
  back();
  game.phase = 'NIGHT';
  toggle();
  game.phase = 'DAY_RESULTS';
  assert.ok(nodes(GameScreen()).some(node => node.type === 'DayResultsView'));
  game.phase = 'GAME_OVER';
  assert.ok(nodes(GameScreen()).some(node => node.type === 'GameOverView'));
  assert.ok(renderControls().some(node => node.type === 'AudioPreferenceControls'));
});

test('only the host can cancel the displayed proposal and supplies its ID and revision', async () => {
  const { cancelProposalCommand } = await load('../src/audio/roomAudioApi.ts', { request: () => {} });
  let playerId = 'host';
  let language = 'sr';
  const status = { revision: 7, narratorLanguage: 'sr', proposal: { requestId:'latest', playerId:'guest' }, members:[] };
  const sent = [];
  const { RoomAudioPanel } = await load('../src/audio/RoomAudioPanel.tsx', {
    ...ui, ...investigationUI, React:{...ui.React, Fragment:'Fragment'}, Switch:'Switch', AudioPreferenceControls:'AudioPreferenceControls',
    useState: () => [true, () => {}], useLanguage: () => ({ language }), cancelProposalCommand,
    useRoom: () => ({ session:{ playerId, room:{ players:[{ id:'host', host:true }, { id:'guest' }] } } }),
    useAudio: () => ({ roomAudio:{ status, send:command => sent.push(command) } }),
  });
  function shared() {
    const component = nodes(RoomAudioPanel()).find(node => typeof node.type === 'function');
    return nodes(component.type());
  }
  const titles = () => shared().map(node => node.props?.title);
  shared().find(node => node.props?.title === 'Otkaži predlog').props.onPress();
  assert.deepEqual(sent, [{ action:'CANCEL_PROPOSAL', requestId:'latest', revision:7 }]);
  language = 'en';
  assert.ok(titles().includes('Cancel proposal'));
  playerId = 'guest';
  assert.ok(!titles().includes('Cancel proposal'));
  shared().find(node => node.props?.title === 'Accept').props.onPress();
  assert.deepEqual(sent[1], { action:'ACCEPT', requestId:'latest', revision:7 });
  status.proposal = null;
  playerId = 'host';
  assert.ok(!titles().includes('Cancel proposal'));
});

test('sound and settings use a header close icon in the game and lobby', async () => {
  const { investigationLobby } = await import('../src/i18n/investigationLobby.ts');
  const { investigation } = await import('../src/components/investigation/theme.ts');
  const { RoomControls } = await load('../src/components/investigation/RoomControls.tsx', {
    ...ui, ...investigationUI, investigation, investigationLobby, React:{...ui.React, Fragment:'Fragment'},
    Image:'Image', require: asset => asset,
    InvestigationDialog:'InvestigationDialog', InvestigationHeaderActions:'InvestigationHeaderActions',
    CinemaHostPanel:'CinemaHostPanel', InvestigationRoomAudio:'InvestigationRoomAudio', HelpLinks:'HelpLinks',
    AudioPreferenceControls:'AudioPreferenceControls',
    useRoom: () => ({ session:null }), useOptionalAudio: () => null,
    useLanguage: () => ({ language:'en', t:translations.en }),
    isCinemaHost: () => host,
    useState: initial => {
      const slot = cursor++;
      if (!(slot in values)) values[slot] = initial;
      return [values[slot], value => { values[slot] = value; }];
    },
  });
  const values = [];
  let cursor = 0;
  let host = true;
  let inGame = false;
  const onBack = () => {};
  const roleCard = { type:'PrivateRolePeekTrigger', props:{}, children:[] };
  const render = () => {
    cursor = 0;
    return nodes(RoomControls(inGame ? {inGame,roleCard} : {onBack}));
  };
  const overlay = (presentation = 'popover') => {
    const dialogs = render().filter(node => node.type === 'InvestigationDialog');
    assert.equal(dialogs.length,1);
    assert.equal(dialogs[0].props.presentation,presentation);
    return dialogs[0];
  };
  const shortcuts = () => {
    const closed = render();
    assert.equal(closed.some(node => node.type === 'InvestigationDialog'),false);
    const header = closed.find(node => node.type === 'InvestigationHeader');
    assert.equal(header.props.title.props.accessibilityLabel,'MAFIJA');
    assert.match(header.props.title.props.source,/mafija-mark\.png$/);
    if (inGame) assert.equal(header.props.action,roleCard);
    else assert.equal(header.props.back.onPress,onBack);
    const trigger = (inGame ? header.props.leading : header.props.action).props;
    assert.equal(trigger.label,'Game controls');
    assert.equal(trigger.icon.props.size,16);
    trigger.onPress();
    const menu = overlay('menu');
    assert.equal(menu.props.title,'Game controls');
    assert.equal(menu.props.alignStart,inGame);
    const actions = nodes(menu).find(node => node.type === 'InvestigationHeaderActions').props;
    assert.equal(actions.vertical,true);
    return actions;
  };
  shortcuts().cinema.onPress();
  assert.equal(overlay().props.title,'Cinema Party TV');
  assert.equal(overlay().props.closeIcon,false);
  assert.equal(nodes(overlay()).find(node => node.type === 'CinemaHostPanel').props.embedded,true);
  overlay().props.onDismiss();
  shortcuts().audio.onPress();
  assert.equal(overlay().props.title,'Sound');
  assert.equal(overlay().props.closeIcon,true);
  overlay().props.onDismiss();
  shortcuts().settings.onPress();
  assert.equal(overlay().props.title,'Settings');
  assert.equal(overlay().props.closeIcon,true);
  overlay().props.onDismiss();

  inGame = true;
  shortcuts().audio.onPress();
  assert.equal(overlay().props.alignStart,true);
  overlay().props.onDismiss();
  host = false;
  assert.equal(shortcuts().cinema,undefined);
});

test('only the current non-departed host gets the Cinema controls', async () => {
  const player = {id:'host', host:true, departed:false};
  const room = {id:'room', code:'123456', players:[player]};
  let session = {room, playerId:'host', sessionToken:'test'};
  const { CinemaHostPanel } = await load('../src/components/cinema/CinemaHostPanel.tsx', {
    ...ui, ...investigationUI, useRoom: () => ({session}),
  });
  assert.equal(CinemaHostPanel().props.code, room.code);
  player.host = false;
  assert.equal(CinemaHostPanel(), null);
  player.host = true;
  player.departed = true;
  assert.equal(CinemaHostPanel(), null);
  session = null;
  assert.equal(CinemaHostPanel(), null);
});

test('Cinema QR pre-fills only a six-digit player join code without joining automatically', async () => {
  const { investigationLobby } = await import('../src/i18n/investigationLobby.ts');
  let params = { roomCode: '123456' };
  const { default: JoinRoom } = await load('../src/app/join-room.tsx', {
    ...ui, ...investigationUI, investigationLobby, RoomEntryScreen: 'RoomEntryScreen', InvestigationInput: 'InvestigationInput', RoomCodeInput: 'RoomCodeInput', useRef: current => ({current}),
    useRoom: () => ({}), useAudio: () => ({}), useRouter: () => ({}),
    useLanguage: () => ({ t: translations.en, language: 'en' }),
    useLocalSearchParams: () => params,
    roomService: { joinRoom: () => assert.fail('QR must not join automatically') },
    useState: value => [typeof value === 'function' ? value() : value, () => {}],
  });
  const roomInput = () => nodes(JoinRoom()).find(node => node.type === 'RoomCodeInput');
  assert.equal(roomInput().props.value, '123456');
  params = { roomCode: '123456&token=invalid' };
  assert.equal(roomInput().props.value, '');
  params = {};
  assert.equal(roomInput().props.value, '');
  assert.equal(roomInput().props.disabled, false);
});

test('lobby audio presentation retains host versus recipient command gates', async () => {
  const { cancelProposalCommand } = await load('../src/audio/roomAudioApi.ts', { request: () => {} });
  let playerId = 'host';
  const status = { revision: 9, narratorLanguage: 'sr', activePlayerId: 'host',
    proposal: { requestId: 'p1', playerId: 'guest' }, members: [] };
  const commands = [];
  const { InvestigationRoomAudio } = await load('../src/audio/RoomAudioPanel.tsx', {
    ...ui, ...investigationUI, React: { ...ui.React, Fragment: 'Fragment' }, cancelProposalCommand,
    useState: value => [value, () => {}], useLanguage: () => ({ language: 'en' }),
    useRoom: () => ({ session: { playerId, room: { players: [{ id: 'host', host: true }, { id: 'guest' }] } } }),
    useAudio: () => ({ roomAudio: { status, send: command => commands.push(command) } }),
  });
  const buttons = () => {
    const panel = InvestigationRoomAudio();
    return nodes(panel.type(panel.props)).filter(node => node.type === 'InvestigationButton');
  };
  buttons().find(button => button.props.label === 'Cancel proposal').props.onPress();
  assert.deepEqual(commands[0], { action: 'CANCEL_PROPOSAL', requestId: 'p1', revision: 9 });
  playerId = 'guest';
  assert.ok(!buttons().some(button => button.props.label === 'Cancel proposal'));
  buttons().find(button => button.props.label === 'Accept').props.onPress();
  assert.deepEqual(commands[1], { action: 'ACCEPT', requestId: 'p1', revision: 9 });
});

test('case closed renders each server outcome in both languages and retains final role details in Controller Mode', async () => {
  const { dayTranslations } = await import('../src/i18n/dayTranslations.ts');
  const { gameTranslations } = await import('../src/i18n/gameTranslations.ts');
  const { investigation } = await import('../src/components/investigation/theme.ts');
  const labels = {
    MAFIA:'mafiaWins', TOWN:'townWins', JESTER:'jesterWins', SERIAL_KILLER:'serialKillerWins',
    EXECUTIONER:'executionerWins', DRAW:'draw',
  };
  let language = 'sr';
  let result;
  let room = { gameId:'game', status:'FINISHED' };
  let cursor = 0;
  const { default: GameOverResultView } = await load('../src/components/game/GameOverResultView.tsx', {
    ...ui, ...investigationUI, investigation, dayTranslations, gameTranslations,
    React:{...ui.React, Fragment:'Fragment'}, ActivityIndicator:'ActivityIndicator',
    EvidenceStamp:'EvidenceStamp', PlayerDossierGrid:'PlayerDossierGrid',
    useRoom: () => ({ session:{ playerId:'self', room } }),
    useLanguage: () => ({ language }), useEffect: () => {},
    useState: initial => [cursor++ === 0 ? result : initial, () => {}],
  });
  const props = {gameId:'game', roomCode:'123456', sessionToken:'fixture'};
  for (language of ['sr', 'en']) {
    for (const [winner, label] of Object.entries(labels)) {
      result = { gameId:'game', winner, round:2, winners:winner === 'DRAW' ? [] : [{id:'self', nickname:'Player'}],
        playerRoles:[
          {id:'self', nickname:'Player', initialRole:'EXECUTIONER', finalRole:'JESTER', finalTeam:'NEUTRAL', finalStatus:'ELIMINATED'},
          {id:'guest', nickname:'Guest', finalRole:'MAFIOSO', finalTeam:'MAFIA', finalStatus:'DEPARTED'},
          {id:'other', nickname:'Other', finalRole:'CIVILIAN', finalTeam:'TOWN', finalStatus:'SURVIVED'},
        ] };
      cursor = 0;
      const full = nodes(GameOverResultView(props));
      const title = dayTranslations[language][label];
      assert.ok(full.some(node => node.type === 'Text' && node.children.includes(title)));
      assert.ok(full.some(node => node.props?.stamp?.props.label === (language === 'sr' ? 'SLUČAJ ZATVOREN' : 'CASE CLOSED')));
      cursor = 0;
      const compact = nodes(GameOverResultView({...props, compact:true}));
      assert.ok(!compact.some(node => node.type === 'Text' && node.children.includes(title)));
      const dossiers = compact.find(node => node.type === 'PlayerDossierGrid').props.players;
      assert.equal(dossiers[0].status, 'eliminated');
      assert.equal(dossiers[0].portraitRole, 'JESTER');
      assert.equal(full.filter(node => node.type === 'PlayerDossierGrid').length, 1);
      assert.equal(dossiers[0].revealedRole.name, gameTranslations[language].roles.JESTER.name);
      assert.deepEqual(dossiers[0].revealedRole, { name: gameTranslations[language].roles.JESTER.name, color: investigation.team.neutral });
      assert.equal(dossiers[1].revealedRole.color, investigation.team.mafia);
      assert.equal(dossiers[2].revealedRole.color, investigation.team.town);
      assert.equal(dossiers[1].status, 'departed');
      assert.equal(dossiers[2].status, 'active');
    }
  }
  const allRoles = Object.keys(gameTranslations.en.roles);
  assert.equal(allRoles.length, 19);
  for (language of ['sr', 'en']) {
    for (const size of [4, 6, 12, 16, 20]) {
      result.playerRoles = Array.from({length:size}, (_, index) => ({
        id: String(index), nickname: `Player ${index}`,
        finalRole: allRoles[index % allRoles.length], finalTeam:'TOWN', finalStatus:'SURVIVED',
      }));
      cursor = 0;
      const players = nodes(GameOverResultView(props)).find(node => node.type === 'PlayerDossierGrid').props.players;
      assert.deepEqual(players.map(player => player.revealedRole.name),
        result.playerRoles.map(player => gameTranslations[language].roles[player.finalRole].name));
      assert.deepEqual(players.map(player => player.portraitRole), result.playerRoles.map(player => player.finalRole));
    }
  }
  for (room of [{gameId:'game', status:'IN_PROGRESS'}, {gameId:'next', status:'FINISHED'}]) {
    cursor = 0;
    assert.ok(!nodes(GameOverResultView(props)).some(node => node.type === 'PlayerDossierGrid'));
  }
  cursor = 0;
  assert.ok(!nodes(GameOverResultView({...props, gameId:'next'})).some(node => node.type === 'PlayerDossierGrid'));
});

test('error acknowledgements use one themed dialog and the existing dismiss handler', async () => {
  const { investigation } = await import('../src/components/investigation/theme.ts');
  const { InvestigationErrorDialog } = await load('../src/components/investigation/controls.tsx', {
    ...ui, InvestigationIcon: 'InvestigationIcon', theme: investigation,
  });
  let dismissed = false;
  const dialog = InvestigationErrorDialog({title:'Action failed', message:'Try again', dismissLabel:'OK',
    onDismiss:() => { dismissed = true; }});
  assert.equal(dialog.props.cancelLabel, 'OK');
  assert.equal(dialog.props.confirm, undefined);
  assert.equal(dialog.props.titleIcon.props.name, 'warning');
  assert.equal(nodes(dialog).find(node => node.props?.accessibilityRole === 'alert').children[0], 'Try again');
  dialog.props.onDismiss();
  assert.ok(dismissed);
});

test('final dossiers show only the name and colored role, with accessible status and a departure mark', async () => {
  const { investigation } = await import('../src/components/investigation/theme.ts');
  const { dossierState } = await import('../src/components/investigation/presentation.ts');
  const { PlayerDossier, DossierPortrait } = await load('../src/components/investigation/dossiers.tsx', {
    ...ui, React:{...ui.React, Fragment:'Fragment'}, theme:investigation, dossierState,
    displayFont:'monospace', InvestigationIcon:'InvestigationIcon', useState:value => [value, () => {}],
    Image:'Image', roleIllustration:(role, variant) => role === 'DOCTOR' ? `doctor-${variant}.webp` : undefined,
  });
  const revealedRole = {name:'Doctor', color:investigation.team.town};
  for (const [status, copy] of [['active','Survived'], ['eliminated','Eliminated'], ['departed','Left the game']]) {
    const card = PlayerDossier({name:'Player', language:'en', status, publicStatusLabel:copy, revealedRole, portraitRole:'DOCTOR'});
    const items = nodes(card);
    assert.deepEqual(items.filter(node => node.type === 'Text').map(node => node.children[0]), ['Player','Doctor']);
    assert.equal(card.props.accessibilityLabel, `Player, Doctor, ${copy}`);
    assert.equal(items.some(node => node.type === 'InvestigationIcon' && node.props.name === 'departure'),
      status === 'departed');
    const portrait = items.find(node => node.type === DossierPortrait);
    assert.equal(portrait.props.crossedOut, status === 'eliminated');
    assert.ok(nodes(DossierPortrait(portrait.props)).some(node => node.type === 'Image' && node.props.source === 'doctor-thumb.webp'));
  }
  const active = nodes(PlayerDossier({name:'Player', language:'en', status:'active'}));
  assert.ok(active.some(node => node.type === 'Text' && node.children[0] === 'In game'));
  assert.ok(!active.some(node => node.type === 'InvestigationIcon'));
  assert.ok(!nodes(DossierPortrait(active.find(node => node.type === DossierPortrait).props)).some(node => node.type === 'Image'));
});
