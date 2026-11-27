import type { PrivateNightReports } from '../types/night';

export function visiblePrivateNightReports<T extends { round: number }>(
  snapshot: PrivateNightReports<T> | null,
  gameId: string,
  round?: number
): T[] | null {
  if (snapshot?.gameId !== gameId) return null;
  return round === undefined ? snapshot.reports : snapshot.reports.filter(report => report.round === round);
}
