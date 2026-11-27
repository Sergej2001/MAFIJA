import type { NightPlayer } from './night';

export type ParallelNightActionType =
  | 'MAFIA_KILL'
  | 'SILENCE'
  | 'CLEAN'
  | 'FRAME'
  | 'INFORM'
  | 'HEAL'
  | 'INVESTIGATE'
  | 'PROTECT'
  | 'SUSPICION';

export interface ParallelNightAction {

  actionType: ParallelNightActionType;

  availableTargets: NightPlayer[];

  optional: boolean;

  selectedTargetId: string | null;
}

export interface ParallelNightState {
  gameId: string;

  round: number;

  alive: boolean;

  canAct: boolean;

  deadline: string;

  serverTime: string;

  mafiaVotingRound: number;

  actions: ParallelNightAction[];

  mafiaVotes: Record<string, string>;
}

export interface ParallelNightActionRequest {
  gameId: string;

  actionType: ParallelNightActionType;

  targetId: string;

  round: number;

  mafiaVotingRound: number;
}