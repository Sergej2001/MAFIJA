import { trackSessionRequest } from './sessionRequests';
import {
  API_BASE_URL,
  API_TIMEOUT,
} from '../constants/api';

import { ApiError } from './roomService';

import type {
  ParallelNightState,
  ParallelNightActionRequest,
} from '../types/parallelNight';

async function request(

  endpoint: string,

  sessionToken: string,

  method: 'GET' | 'POST' = 'GET',

  body?: ParallelNightActionRequest

): Promise<ParallelNightState> {

  const controller = new AbortController();

  const untrack = trackSessionRequest(sessionToken, controller);
  const timeout = setTimeout(
    () => controller.abort(),
    API_TIMEOUT
  );

  try {

    const response = await fetch(

      `${API_BASE_URL}${endpoint}`,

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

      let message = `HTTP ${response.status}`;

      try {

        const data = await response.json();

        message =
          data.detail ??
          data.message ??
          message;

      } catch {
        // Response has no JSON error body.
      }

      throw new ApiError(
        response.status,
        message
      );
    }

    return await response.json() as ParallelNightState;

  } finally {

    untrack();
    clearTimeout(timeout);
  }
}

function nightPath(roomCode: string) {

  return `/rooms/${encodeURIComponent(roomCode)}/game/night`;
}

export const parallelNightService = {

  getState(

    roomCode: string,

    sessionToken: string

  ): Promise<ParallelNightState> {

    return request(

      nightPath(roomCode),

      sessionToken
    );
  },

  submitAction(

    roomCode: string,

    sessionToken: string,

    action: ParallelNightActionRequest

  ): Promise<ParallelNightState> {

    return request(

      `${nightPath(roomCode)}/action`,

      sessionToken,

      'POST',

      action
    );
  },
};