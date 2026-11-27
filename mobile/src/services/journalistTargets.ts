import type { NightPlayer } from '../types/night';

export function toggleJournalistTarget(
  selected: readonly string[],
  targetId: string,
  available: readonly NightPlayer[]
): readonly string[] {
  if (selected.includes(targetId)) return selected.filter(id => id !== targetId);
  if (selected.length >= 2 || !available.some(player => player.id === targetId)) return selected;
  return [...selected, targetId];
}

export function isValidJournalistPair(
  selected: readonly string[],
  available: readonly NightPlayer[]
): selected is readonly [string, string] {
  return selected.length === 2 && selected[0] !== selected[1] &&
    selected.every(id => available.some(player => player.id === id));
}
