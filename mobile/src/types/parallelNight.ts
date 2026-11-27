import type { NightPlayer } from './night';

export type ParallelNightActionType =
  | 'MAFIA_KILL'
  | 'SILENCE'
  | 'HYPNOTIZE'
  | 'JAIL'
  | 'REVIVE'
  | 'MIMIC_TARGET'
  | 'SHERIFF_ATTACK'
  | 'SERIAL_ATTACK'
  | 'CLEAN'
  | 'FRAME'
  | 'INFORM'
  | 'HEAL'
  | 'INVESTIGATE'
  | 'COMPARE_TEAMS'
  | 'PROTECT'
  | 'SUSPICION';

export interface ParallelNightAction {

  actionType: ParallelNightActionType;

  availableTargets: NightPlayer[];

  optional: boolean;

  selectedTargetId: string | null;

  selectedTargetIds?: string[];

  locked?: boolean;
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

  targetId: string | null;

  secondTargetId?: string;

  round: number;

  mafiaVotingRound: number;
}