import { request } from './roomService';
import { roomSettingsPayload } from './roomSettings';
import type { Room, RoomSettings } from '../types/room';

export const rematchService = {
  resetGame(roomCode: string, sessionToken: string, gameId: string) {
    return request<Room>(`/rooms/${roomCode}/game/reset`, {
      method: 'POST',
      headers: { 'X-Session-Token': sessionToken },
      body: JSON.stringify({ gameId }),
    });
  },

  updateSettings(roomCode: string, sessionToken: string, settings: RoomSettings, signal: AbortSignal) {
    return request<Room>(`/rooms/${roomCode}/game/settings`, {
      method: 'PUT',
      headers: { 'X-Session-Token': sessionToken },
      body: JSON.stringify(roomSettingsPayload(settings)),
      signal,
    });
  },
};
