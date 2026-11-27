import type { PrivateNightReports } from '../types/night';

export function visiblePrivateNightReports<T extends { round: number }>(
  snapshot: PrivateNightReports<T> | null,
  gameId: string,
  round?: number
): T[] | null {
  if (snapshot?.gameId !== gameId) return null;
  return round === undefined ? snapshot.reports : snapshot.reports.filter(report => report.round === round);
}

export function publishedReportRound(
  game: { gameId: string; phase: string; round: number } | null,
  gameId: string,
) {
  if (!game || game.gameId !== gameId) return 0;
  return game.phase === 'NIGHT' || game.phase === 'ROLE_REVEAL' ? game.round - 1 : game.round;
}
