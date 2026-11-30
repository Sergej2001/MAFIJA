import type { NarratorLanguage } from './roomAudioApi';
import type { PublicScene } from './scenes';

export type NarrationClip = {
  id: string; category: string; priority: number;
  sr: number | null; en: number | null;
};

export function narrationEvents(scene: PublicScene): string[] {
  switch (scene.phase) {
    case 'WAITING': return ['rematch'];
    case 'ROLE_REVEAL': return ['game_start', 'role_reveal'];
    case 'NIGHT': return ['night_start'];
    case 'DAY_RESULTS': {
      const count = scene.eliminated ?? 0;
      const result = count === 0 ? 'morning_no_deaths' : count === 1 ? 'morning_one_death' : 'morning_multiple_deaths';
      return ['morning_start', result, ...(scene.revived ? ['public_revival'] : [])];
    }
    case 'DISCUSSION': return ['discussion_start'];
    case 'VOTING': return ['vote_start'];
    case 'VOTE_RESULTS':
      if (scene.voteOutcome === 'ELIMINATED') return ['vote_elimination'];
      if (scene.voteOutcome === 'TIE') return ['vote_tie_no_elimination'];
      return scene.voteOutcome === 'SKIPPED' || scene.voteOutcome === 'NO_VOTES' ? ['vote_no_elimination'] : [];
    case 'GAME_OVER':
      return scene.winner ? [scene.winner === 'DRAW' ? 'game_draw' : `win_${scene.winner.toLowerCase()}`] : [];
  }
}

function hash(value: string) {
  let result = 0;
  for (const character of value) result = (Math.imul(result, 31) + character.charCodeAt(0)) >>> 0;
  return result;
}

export function createNarrationTimeline(clips: readonly NarrationClip[], language: NarratorLanguage = 'en') {
  let previous: string | undefined;
  let phase: string | undefined;
  const selected = new Map<string, string>();
  return {
    observe(context: string, scene: PublicScene, carry = false) {
      const event = `${context}/${scene.phase}/${scene.round}`;
      if (event === phase) return null;
      const live = previous === context || carry;
      previous = context;
      phase = event;
      if (!live) return [];
      return narrationEvents(scene).flatMap(category => {
        const ranked = clips.flatMap(clip => {
          const seconds = clip[language];
          return clip.category === category && seconds !== null ? [{ clip, seconds }] : [];
        }).sort((a, b) => a.seconds - b.seconds).map(entry => entry.clip);
        // Leave room for following announcements in result phases and for the voting clock.
        const draw = hash(`${event}/${category}`);
        const preferShort = ['NIGHT', 'DAY_RESULTS', 'VOTING'].includes(scene.phase)
          && hash(`length/${category}/${event}`) % 5 !== 0;
        const preferred = scene.phase === 'NIGHT' && scene.round === 1
          ? ranked.slice(-Math.ceil(ranked.length / 2))
          : preferShort ? ranked.slice(0, Math.ceil(ranked.length / 2)) : ranked;
        const different = preferred.filter(clip => clip.id !== selected.get(category));
        const pool = different.length ? different : preferred;
        const chosen = pool[draw % pool.length];
        if (!chosen) return [];
        selected.set(category, chosen.id);
        return [chosen];
      }).sort((a, b) => b.priority - a.priority);
    },
    reset() { previous = undefined; phase = undefined; },
  };
}

export function narrationKey(clip: NarrationClip, language: NarratorLanguage, remainingSeconds: number) {
  const seconds = clip[language];
  return seconds !== null && seconds + 0.25 < remainingSeconds ? `${clip.id}-${language}` : undefined;
}

export function createBilingualNarrationTimeline(clips: readonly NarrationClip[]) {
  const srTimeline = createNarrationTimeline(clips, 'sr');
  const enTimeline = createNarrationTimeline(clips, 'en');
  return {
    observe(context: string, scene: PublicScene, carry = false) {
      const sr = srTimeline.observe(context, scene, carry);
      const en = enTimeline.observe(context, scene, carry);
      if (sr === null || en === null) return null;
      const byCategory = new Map<string, Partial<Record<NarratorLanguage, NarrationClip>>>();
      for (const [language, variants] of [['sr', sr], ['en', en]] as const) {
        for (const clip of variants) {
          const choices = byCategory.get(clip.category) ?? {};
          choices[language] = clip;
          byCategory.set(clip.category, choices);
        }
      }
      return narrationEvents(scene).flatMap(category => {
        const choices = byCategory.get(category);
        return choices ? [choices] : [];
      }).sort((a, b) => (b.sr?.priority ?? b.en?.priority ?? 0) - (a.sr?.priority ?? a.en?.priority ?? 0));
    },
    reset() { srTimeline.reset(); enTimeline.reset(); },
  };
}

export function localizedNarrationKey(
  choices: Partial<Record<NarratorLanguage, NarrationClip>>,
  language: NarratorLanguage, remainingSeconds: number,
) {
  const clip = choices[language];
  return clip ? narrationKey(clip, language, remainingSeconds) : undefined;
}
