import {
  API_BASE_URL,
  API_TIMEOUT,
} from '../constants/api';

import type {
  Room,
  RoomSettings,
} from '../types/room';

async function request(
  roomCode: string,
  sessionToken: string,
  endpoint: string,
  method: 'GET' | 'POST' | 'PUT',
  body?: object
) {

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    API_TIMEOUT
  );

  try {

    const response = await fetch(
      `${API_BASE_URL}/rooms/${roomCode}/game${endpoint}`,
      {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Token': sessionToken,
        },
        body: body
          ? JSON.stringify(body)
          : undefined,
        signal: controller.signal,
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return await response.json();

  } finally {

    clearTimeout(timeout);
  }
}

export const rematchService = {

  async getGameId(
    roomCode: string,
    sessionToken: string
  ): Promise<string> {

    const game = await request(
      roomCode,
      sessionToken,
      '',
      'GET'
    );

    if (!game.gameId || game.phase !== 'GAME_OVER') {
      throw new Error('Game is not finished');
    }

    return game.gameId;
  },

  async resetGame(
    roomCode: string,
    sessionToken: string,
    gameId: string
  ): Promise<Room> {

    return request(
      roomCode,
      sessionToken,
      '/reset',
      'POST',
      { gameId }
    );
  },

  async updateSettings(
    roomCode: string,
    sessionToken: string,
    settings: RoomSettings
  ): Promise<Room> {

    return request(
      roomCode,
      sessionToken,
      '/settings',
      'PUT',
      settings
    );
  },
};