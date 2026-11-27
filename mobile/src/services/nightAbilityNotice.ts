import type { DayActionState } from '../types/day';

type MorningState = Pick<DayActionState, 'gameId' | 'round' | 'phase' | 'nightAbilityBlocked'>;

export function canShowNightAbilityNotice(state: MorningState | null, gameId: string, round: number): boolean {
  return state?.gameId === gameId && state.round === round &&
    state.phase === 'DAY_RESULTS' && state.nightAbilityBlocked === true;
}
