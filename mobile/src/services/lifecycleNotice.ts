import type { GameState, PrivateRole } from '../types/game';

export function currentLifecycleNotice(
  privateRole: Pick<PrivateRole, 'gameId' | 'lifecycleNotice'>,
  game: Pick<GameState, 'gameId' | 'round' | 'phase'>
) {
  const notice = privateRole.lifecycleNotice;
  return privateRole.gameId === game.gameId && notice?.round === game.round && notice.phase === game.phase
    ? notice
    : undefined;
}
