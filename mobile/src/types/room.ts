export type GameMode = 'CLASSIC' | 'EXTENDED';

export type RoomStatus =
  | 'WAITING'
  | 'IN_PROGRESS'
  | 'FINISHED';

export interface Player {
  id: string;
  nickname: string;
  host: boolean;
  alive: boolean;
}

export interface RoomSettings {
  maxPlayers: number;
  discussionTime: number;
  gameMode: GameMode;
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
  playerId: string;
  sessionToken: string;
  room: Room;
}

export interface CreateRoomRequest {
  nickname: string;
  maxPlayers: number;
  discussionTime: number;
  gameMode: GameMode;
}

export interface JoinRoomRequest {
  nickname: string;
}