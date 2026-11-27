import type { DayActionState } from '../types/day';

type Notice = 'nightAbilityBlocked' | 'shieldSpentTonight' | 'executionerBecameJester';
type MorningState = Pick<DayActionState, 'gameId' | 'round' | 'phase' | Notice>;

export function canShowNightAbilityNotice(
  state: MorningState | null, gameId: string, round: number, notice: Notice = 'nightAbilityBlocked'
): boolean {
  return state?.gameId === gameId && state.round === round &&
    state.phase === 'DAY_RESULTS' && state[notice] === true;
}
