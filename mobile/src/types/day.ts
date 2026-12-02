import type { GamePhase, Role, Team } from './game';
import type { EliminatedPlayer, NightPlayer } from './night';

export type VoteOutcome =
  | 'ELIMINATED'
  | 'TIE'
  | 'SKIPPED'
  | 'NO_VOTES';

export type Winner =
  | 'MAFIA'
  | 'TOWN'
  | 'JESTER'
  | 'SERIAL_KILLER'
  | 'EXECUTIONER'
  | 'DRAW';

export interface DayActionState {

  round: number;

  phase: GamePhase;

  alive: boolean;

  silenced: boolean;

  nightAbilityBlocked?: boolean;
  shieldSpentTonight?: boolean;
  executionerBecameJester?: boolean;

  deadline: string | null;

  serverTime: string;

  confirmedPlayerCount: number;

  requiredConfirmationCount: number;

  confirmed: boolean;

  canConfirm: boolean;

  votedPlayerCount: number;

  eligibleVoterCount: number;

  voted: boolean;

  canVote: boolean;

  availableTargets: NightPlayer[];

  selectedTargetId: string | null;

  skipped: boolean;

  gameId: string;

  discussionSkipVoteCount: number;

  requiredDiscussionSkipVotes: number;

  votedToSkipDiscussion: boolean;

  canVoteToSkipDiscussion: boolean;
  allowDiscussionSkip?: boolean;
  allowEliminationSkip?: boolean;
}

export interface ConfirmDayRequest {
  gameId: string;

  round: number;
}

export interface DiscussionSkipRequest {

  gameId: string;

  round: number;

  skip: boolean;
}

export interface DayVoteRequest {
  gameId: string;

  round: number;

  targetId: string | null;

  skip: boolean;
}

export interface CandidateResult {

  playerId: string;

  nickname: string;

  votes: number;
}

export interface VoteResult {
  gameId: string;

  round: number;

  outcome: VoteOutcome;

  eliminatedPlayer: EliminatedPlayer | null;

  candidates: CandidateResult[];

  skipVotes: number;

  totalVoters: number;

  submittedVotes: number;
}

export type FinalPlayerStatus = 'SURVIVED' | 'ELIMINATED' | 'DEPARTED';

export interface GameResult {
  gameId: string;

  winner: Winner;

  round: number;

  winners: NightPlayer[];

  playerRoles: (NightPlayer & { initialRole: Role; finalRole: Role; finalTeam: Team; finalStatus: FinalPlayerStatus })[];
}