export interface NightPlayer {
  id: string;
  nickname: string;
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