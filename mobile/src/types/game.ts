export type Team =
  | 'MAFIA'
  | 'TOWN'
  | 'NEUTRAL';

export type Role =
  | 'MAFIOSO'
  | 'SILENCER'
  | 'CIVILIAN'
  | 'DOCTOR'
  | 'DETECTIVE'
  | 'BODYGUARD'
  | 'MAYOR'
  | 'JESTER';

export type GamePhase =
  | 'ROLE_REVEAL'
  | 'NIGHT'
  | 'DAY_RESULTS'
  | 'DISCUSSION'
  | 'VOTING'
  | 'VOTE_RESULTS'
  | 'GAME_OVER';

export interface GameState {
  phase: GamePhase;
  round: number;
  readyPlayerCount: number;
  totalPlayerCount: number;
}

export interface PrivateRole {
  role: Role;
  team: Team;
  ready: boolean;
  mafiaTeammateIds: string[];
  partnerId: string | null;
}