import { AudioManager } from '../shared-audio/manager.js';
import { createEffectTimeline, createPublicEffectQueue } from '../shared-audio/effects.js';
import { createBilingualNarrationTimeline, localizedNarrationKey } from '../shared-audio/narration.js';
import { defaults } from '../shared-audio/preferences.js';
import type { Category } from '../shared-audio/preferences.js';
import { createScenePlayback } from '../shared-audio/scenes.js';
import type { PublicScene } from '../shared-audio/scenes.js';
import { audioCatalog, narrationIndex } from '../shared-audio/catalog.js';
import type { BrowserAudioAdapter } from './browser-adapter.js';

type Language = 'sr' | 'en';

export function createPublicPlayer(adapter: BrowserAudioAdapter) {
  const levels = defaults();
  const manager = new AudioManager(adapter, audioCatalog, levels);
  manager.setOutputAllowed(false);
  let current: { context: string; sequence: number; scene: PublicScene } | undefined;
  let language: Language = 'sr';
  let tick: ReturnType<typeof setInterval> | undefined;
  let clockOffset = 0;

  const now = () => performance.now() + clockOffset;
  const allowed = () => adapter.allowed();
  const narrator = createBilingualNarrationTimeline(narrationIndex);
  const effectTimeline = createEffectTimeline();
  const scenes = createScenePlayback(manager, allowed, now, key => Object.hasOwn(audioCatalog, key));
  const lateVote = () => current?.scene.phase === 'VOTING'
    && Date.parse(current.scene.votingDeadline ?? '') - now() <= 10000;
  const effects = createPublicEffectQueue(manager, () => allowed() && !lateVote());

  function clear() {
    clearInterval(tick);
    tick = undefined;
    manager.setOutputAllowed(false);
    manager.setScope(null);
    effects.reset();
    effectTimeline.reset();
    narrator.reset();
    scenes.reset();
    current = undefined;
  }

  function reconcile() {
    if (!allowed()) return;
    if (lateVote()) effects.reset();
    scenes.reconcile();
  }

  function observe(context: string, sequence: number, scene: PublicScene, serverNow: number) {
    if (!allowed() || !Number.isSafeInteger(sequence) || !Number.isFinite(serverNow)) return;
    if (current && (sequence < current.sequence || (sequence === current.sequence
      && (context !== current.context || scene.phase !== current.scene.phase || scene.round !== current.scene.round)))) return;
    clockOffset = serverNow - performance.now();
    if (context !== current?.context) {
      clear();
      manager.setScope(context);
    }
    manager.setOutputAllowed(true);
    const scoped = { context, sequence, scene: { ...scene, nightDeadline: null } };
    current = scoped;
    const clips = narrator.observe(context, scoped.scene);
    if (clips !== null) {
      manager.stop('NARRATOR');
      effects.reset();
      for (const choices of clips) {
        const remaining = () => {
          if (!allowed() || current?.context !== context || current.sequence !== sequence) return 0;
          const end = current.scene.phaseDeadline;
          return end ? (Date.parse(end) - now()) / 1000 : Infinity;
        };
        manager.enqueueNarration({
          resolve: () => localizedNarrationKey(choices, language, remaining()),
          canStart: key => localizedNarrationKey(choices, language, remaining()) === key,
        });
      }
    }
    effects.enqueue(effectTimeline.observe(context, scoped.scene, []));
    scenes.observe(context, scoped.scene);
    tick ??= setInterval(reconcile, 100);
  }

  return {
    observe,
    stop: clear,
    setLanguage(value: Language) { language = value; },
    setMaster: (value: number) => adapter.setMaster(value),
    setVolume(category: Category, value: number) {
      if (!Number.isFinite(value)) return;
      levels[category].volume = Math.max(0, Math.min(1, value));
      manager.setPreferences(levels);
    },
    diagnostics: () => manager.diagnostics(),
  };
}
