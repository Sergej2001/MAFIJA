import {
  API_BASE_URL,
  API_TIMEOUT,
} from '../constants/api';

import type {
  CreateRoomRequest,
  JoinRoomRequest,
  Room,
  RoomSession,
} from '../types/room';

import type {
  GameState,
  PrivateRole,
} from '../types/game';

import type {
  NightActionState,
  NightActionRequest,
  NightResult,
  InvestigationResult,
} from '../types/night';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    API_TIMEOUT
  );

  try {

    const response = await fetch(
      `${API_BASE_URL}${endpoint}`,
      {
        ...options,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
      }
    );

    if (!response.ok) {

      const error = await response
        .json()
        .catch(() => null);

      throw new ApiError(
        response.status,
        error?.detail ||
          error?.message ||
          `HTTP ${response.status}`
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;

  } finally {

    clearTimeout(timeout);
  }
}

export const roomService = {

  createRoom(data: CreateRoomRequest) {

    return request<RoomSession>('/rooms', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  joinRoom(
    code: string,
    data: JoinRoomRequest
  ) {

    return request<RoomSession>(
      `/rooms/${code}/join`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
  },

  getRoom(code: string) {

    return request<Room>(
      `/rooms/${code}`
    );
  },

  leaveRoom(
    code: string,
    sessionToken: string
  ) {

    return request<void>(
      `/rooms/${code}/leave`,
      {
        method: 'POST',
        headers: {
          'X-Session-Token': sessionToken,
        },
      }
    );
  },

  startGame(
    code: string,
    sessionToken: string
  ) {

    return request<Room>(
      `/rooms/${code}/game/start`,
      {
        method: 'POST',
        headers: {
          'X-Session-Token': sessionToken,
        },
      }
    );
  },

  getGame(
    code: string,
    sessionToken: string
  ) {

    return request<GameState>(
      `/rooms/${code}/game`,
      {
        headers: {
          'X-Session-Token': sessionToken,
        },
      }
    );
  },

  getMyRole(
    code: string,
    sessionToken: string
  ) {

    return request<PrivateRole>(
      `/rooms/${code}/game/my-role`,
      {
        headers: {
          'X-Session-Token': sessionToken,
        },
      }
    );
  },

  confirmRole(
    code: string,
    sessionToken: string,
    gameId: string
  ) {

    return request<GameState>(
      `/rooms/${code}/game/ready`,
      {
        method: 'POST',
        body: JSON.stringify({ gameId }),
        headers: {
          'X-Session-Token': sessionToken,
        },
      }
    );
  },

  getNightAction(
    code: string,
    sessionToken: string
  ) {

    return request<NightActionState>(
      `/rooms/${code}/game/night`,
      {
        headers: {
          'X-Session-Token': sessionToken,
        },
      }
    );
  },

  submitNightAction(
    code: string,
    sessionToken: string,
    data: NightActionRequest
  ) {

    return request<NightActionState>(
      `/rooms/${code}/game/night/action`,
      {
        method: 'POST',
        headers: {
          'X-Session-Token': sessionToken,
        },
        body: JSON.stringify(data),
      }
    );
  },

  getNightResult(
    code: string,
    sessionToken: string
  ) {

    return request<NightResult>(
      `/rooms/${code}/game/night/result`,
      {
        headers: {
          'X-Session-Token': sessionToken,
        },
      }
    );
  },

  getInvestigation(
    code: string,
    sessionToken: string
  ) {

    return request<InvestigationResult>(
      `/rooms/${code}/game/night/investigation`,
      {
        headers: {
          'X-Session-Token': sessionToken,
        },
      }
    );
  },
};