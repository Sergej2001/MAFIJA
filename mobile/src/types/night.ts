export type NightActionType =
  | 'MAFIA_KILL'
  | 'SILENCE'
  | 'HEAL'
  | 'INVESTIGATE'
  | 'PROTECT';

export interface NightPlayer {
  id: string;
  nickname: string;
}

export interface NightActionState {
  round: number;
  alive: boolean;
  canAct: boolean;
  actionType: NightActionType | null;
  deadline: string | null;
  serverTime: string;
  mafiaVotingRound: number;
  availableTargets: NightPlayer[];
  selectedTargetId: string | null;
  mafiaVoteCounts: Record<string, number>;
}

export interface NightActionRequest {
  actionType: NightActionType;
  targetId: string;
  round: number;
  mafiaVotingRound: number;
}

export interface NightResult {
  gameId: string;
  round: number;
  eliminatedPlayers: NightPlayer[];
  silencedPlayer: NightPlayer | null;
}

export interface InvestigationResult {
  gameId: string;
  round: number;
  targetId: string;
  targetNickname: string;
  mafia: boolean;
}