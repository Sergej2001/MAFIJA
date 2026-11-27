export type Team =
  | 'MAFIA'
  | 'TOWN'
  | 'NEUTRAL';

export type Role =
  | 'MAFIOSO'
  | 'SILENCER'
  | 'CLEANER'
  | 'FRAMER'
  | 'INFORMANT'
  | 'HYPNOTIST'
  | 'JAILOR'
  | 'SHERIFF'
  | 'SERIAL_KILLER'
  | 'EXECUTIONER'
  | 'PRIEST'
  | 'MIMIC'
  | 'CIVILIAN'
  | 'DOCTOR'
  | 'DETECTIVE'
  | 'JOURNALIST'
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
  gameId: string;
  phase: GamePhase;
  round: number;
  readyPlayerCount: number;
  totalPlayerCount: number;
  roleRevealDeadline: string | null;
  serverTime: string;
}

export interface PrivateRole {
  gameId: string;
  role: Role;
  team: Team;
  ready: boolean;
  mafiaTeammateIds: string[];
  partnerId: string | null;
  shieldAvailable?: boolean;
  executionerTargetId?: string;
  mimicTargetId?: string;
  revivalAvailable?: boolean;
  reportRoles?: ('DETECTIVE' | 'INFORMANT' | 'JOURNALIST')[];
  lifecycleNotice?: LifecycleNotice;
}

export interface LifecycleNotice {
  round: number;
  phase: GamePhase;
  revived: boolean;
  revivedSomeone: boolean;
  transformed: boolean;
  silencerTransformed?: boolean;
}
