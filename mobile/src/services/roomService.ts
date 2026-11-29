import { trackSessionRequest } from './sessionRequests';
import {
  API_BASE_URL,
  API_TIMEOUT,
} from '../constants/api';

import type {
  CreateRoomRequest,
  JoinRoomRequest,
  Room,
  RoomSession,
  SessionSnapshot,
} from '../types/room';

import type {
  GameState,
} from '../types/game';

import type {
  NightResult,
  InformantReport,
  JournalistReport,
  PrivateNightReports,
  InvestigationResult,
} from '../types/night';

import { ApiError } from './roomApiError';
import { roomSettingsPayload } from './roomSettings';
export { ApiError } from './roomApiError';

export async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {

  const controller = new AbortController();
  const abort = () => controller.abort();
  const signal = options.signal;
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort);

  const untrack = trackSessionRequest(new Headers(options.headers).get('X-Session-Token') ?? undefined, controller);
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

      throw await ApiError.fromResponse(response);
    }

    if (response.status === 202 || response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;

  } finally {

    untrack();
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

export const roomService = {

  createRoom(data: CreateRoomRequest) {

    return request<RoomSession>('/rooms', {
      method: 'POST',
      body: JSON.stringify({ nickname: data.nickname, ...roomSettingsPayload(data) }),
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

  getSessionSnapshot(code: string, sessionToken: string, signal: AbortSignal) {
    return request<SessionSnapshot>(`/rooms/${code}/game/session`, {
      headers: { 'X-Session-Token': sessionToken },
      signal,
    });
  },

  leaveGame(code: string, token: string, gameId: string, signal: AbortSignal) {
    return request<void>(`/rooms/${code}/game/leave`, {
      method: 'POST',
      headers: { 'X-Session-Token': token },
      body: JSON.stringify({ gameId }),
      signal,
    });
  },

  sendPresence(code: string, token: string, signal: AbortSignal) {
    return request<void>(`/rooms/${code}/presence`, {
      method: 'POST',
      headers: { 'X-Session-Token': token },
      signal,
    });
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

  getInformantReports(code: string, sessionToken: string) {
    return request<PrivateNightReports<InformantReport>>(
      `/rooms/${code}/game/night/informant-reports`,
      { headers: { 'X-Session-Token': sessionToken } }
    );
  },

  getJournalistReports(code: string, sessionToken: string) {
    return request<PrivateNightReports<JournalistReport>>(
      `/rooms/${code}/game/night/journalist-reports`,
      { headers: { 'X-Session-Token': sessionToken } }
    );
  },

  getDetectiveReports(code: string, sessionToken: string) {
    return request<PrivateNightReports<Omit<InvestigationResult, 'gameId'>>>(
      `/rooms/${code}/game/night/detective-reports`,
      { headers: { 'X-Session-Token': sessionToken } }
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
