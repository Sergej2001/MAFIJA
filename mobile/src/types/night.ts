import type { Role } from './game';

export interface NightPlayer {
  id: string;
  nickname: string;
}

export interface EliminatedPlayer extends NightPlayer {
  role?: Role;
}

export interface NightResult {
  gameId: string;
  round: number;
  eliminatedPlayers: EliminatedPlayer[];
  revivedPlayers?: NightPlayer[];
  silencedPlayer: NightPlayer | null;
}

export interface InvestigationResult {
  gameId: string;
  round: number;
  targetId: string;
  targetNickname: string;
  mafia: boolean;
}

export interface PrivateNightReports<T> {
  gameId: string;
  reports: T[];
}

export interface InformantReport {
  round: number;
  targetId: string;
  targetNickname: string;
  role: Role;
}

export interface JournalistReport {
  round: number;
  first: NightPlayer;
  second: NightPlayer;
  sameTeam: boolean;
}
