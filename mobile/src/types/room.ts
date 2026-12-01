import type { GameState, PrivateRole, Role } from './game';

export type GameMode = 'CLASSIC' | 'EXTENDED' | 'CUSTOM';
export type SpecialistRole = Exclude<Role, 'MAFIOSO' | 'CIVILIAN'>;
export type RoleStatus = 'OFF' | 'RANDOM' | 'REQUIRED';

export interface CustomPhaseOptions {
  nightSeconds: number;
  votingSeconds: number;
  revealRoleOnElimination: boolean;
  allowDiscussionSkip: boolean;
  allowEliminationSkip: boolean;
}

export interface CustomRules extends CustomPhaseOptions {
  mafiaCount: number;
  roleStatuses: Record<SpecialistRole, RoleStatus>;
}

export type RoomStatus =
  | 'WAITING'
  | 'IN_PROGRESS'
  | 'FINISHED';

export interface Player {
  id: string;
  nickname: string;
  host: boolean;
  alive: boolean;
  departed?: boolean;
}

export interface RoomSettings {
  maxPlayers: number;
  discussionTime: number;
  gameMode: GameMode;
  customRules?: CustomRules;
}

export interface Room {
  id: string;
  code: string;
  status: RoomStatus;
  gameId: string | null;
  settings: RoomSettings;
  players: Player[];
}

export interface RoomSession {
  cinemaControllerActive?: boolean;
  playerId: string;
  sessionToken: string;
  room: Room;
}

export interface SessionSnapshot {
  cinemaControllerActive?: boolean;
  playerId: string;
  room: Room;
  game: GameState | null;
  privateRole: PrivateRole | null;
}

export interface CreateRoomRequest extends RoomSettings {
  nickname: string;
}

export interface JoinRoomRequest {
  nickname: string;
}
