import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

import { createPreferenceStore, preferenceStorage } from '../src/audio/preferences.ts';
import { translations } from '../src/i18n/translations.ts';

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
      `const { ${Object.keys(dependencies).join(', ')} } = globalThis[Symbol.for(${JSON.stringify(path)})];\n${code}`,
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

test('home exposes a single Settings entry and navigates to the shared screen', async () => {
  const navigated = [];
  const { default: Home } = await load('../src/app/index.tsx', {
    ...ui, useRouter: () => ({ push: route => navigated.push(route) }),
    useLanguage: () => ({ t: translations.sr }), useRoom: () => ({}),
  });
  const pressables = nodes(Home()).filter(node => node.type === 'Pressable');
  assert.equal(pressables.length, 1);
  assert.equal(pressables[0].props.accessibilityLabel, 'Podešavanja');
  pressables[0].props.onPress();
  assert.deepEqual(navigated, ['/settings']);
});

test('the Settings language controls use the current language provider and localize both sections', async () => {
  let language = 'sr';
  const { default: Settings } = await load('../src/app/settings.tsx', {
    ...ui, AppScreen: 'AppScreen', AudioPreferenceControls: 'AudioPreferenceControls',
    AUDIO_PILOT_ENABLED: false, useRouter: () => ({}),
    useLanguage: () => ({ language, t: translations[language], setLanguage: value => { language = value; } }),
  });
  const initial = nodes(Settings());
  assert.deepEqual(initial.filter(n => n.props?.accessibilityRole === 'header').map(n => n.children[0]),
    ['Opšte', 'Zvuk i vibracije']);
  const choices = initial.filter(n => n.props?.accessibilityRole === 'radio');
  assert.equal(choices[0].props.accessibilityState.checked, true);
  choices[1].props.onPress();
  const english = nodes(Settings());
  assert.equal(english[0].props.title, 'Settings');
  assert.deepEqual(english.filter(n => n.props?.accessibilityRole === 'header').map(n => n.children[0]),
    ['General', 'Sound and vibration']);
  assert.equal(english.some(n => n.props?.title === translations.en.settings.audioPilot), false);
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
