import type { DayActionState } from '../types/day';
import type { EliminatedPlayer } from '../types/night';
import type { Room } from '../types/room';

export function phaseSeconds(room: Room | undefined, gameId: string, phase: 'NIGHT' | 'DISCUSSION' | 'VOTING',
                             runoff = false): number {
  if (phase === 'NIGHT' && runoff) return 30;
  const settings = room?.gameId === gameId ? room.settings : undefined;
  if (phase === 'DISCUSSION') return settings?.discussionTime ?? 120;
  const rules = settings?.gameMode === 'CUSTOM' ? settings.customRules : undefined;
  return (phase === 'NIGHT' ? rules?.nightSeconds : rules?.votingSeconds) ?? 30;
}

export function secondsUntilDeadline(deadline: string | null | undefined, now: number, clockOffset: number): number {
  return deadline ? Math.max(0, Math.ceil((Date.parse(deadline) - (now + clockOffset)) / 1000)) : 0;
}

export function localNightDeadline(
  deadline: string, serverTime: string, sentAt: number, receivedAt: number,
): number {
  const serverRemaining = Date.parse(deadline) - Date.parse(serverTime);
  return receivedAt + serverRemaining - (receivedAt - sentAt) / 2;
}

export function canShowSkip(flags: Pick<DayActionState, 'allowDiscussionSkip' | 'allowEliminationSkip'> | null,
                            kind: 'discussion' | 'elimination'): boolean {
  return (kind === 'discussion' ? flags?.allowDiscussionSkip : flags?.allowEliminationSkip) !== false;
}

export function eliminatedPlayerLabel(player: EliminatedPlayer, roleName: (role: NonNullable<EliminatedPlayer['role']>) => string): string {
  return player.role ? `${player.nickname} · ${roleName(player.role)}` : player.nickname;
}
