import { trackSessionRequest } from './sessionRequests';
import {
  API_BASE_URL,
  API_TIMEOUT,
} from '../constants/api';

import type {
  DayActionState,
  ConfirmDayRequest,
  DiscussionSkipRequest,
  DayVoteRequest,
  VoteResult,
  GameResult,
} from '../types/day';

export class DayApiError extends Error {

  public readonly status: number;

  constructor(
    status: number,
    message: string
  ) {

    super(message);

    this.name = 'DayApiError';

    this.status = status;
  }
}

async function request<T>(

  endpoint: string,

  sessionToken: string,

  method: 'GET' | 'POST' = 'GET',

  body?: unknown

): Promise<T> {

  const controller =
    new AbortController();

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

          'Content-Type':
            'application/json',

          'X-Session-Token':
            sessionToken,
        },

        body:
          body === undefined
            ? undefined
            : JSON.stringify(body),

        signal: controller.signal,
      }
    );

    if (!response.ok) {

      let message =
        `HTTP ${response.status}`;

      try {

        const data =
          await response.json();

        message =
          data.detail ??
          data.message ??
          message;

      } catch {
        // Response has no JSON error body.
      }

      throw new DayApiError(
        response.status,
        message
      );
    }

    return await response.json() as T;

  } finally {

    untrack();
    clearTimeout(timeout);
  }
}

function gamePath(roomCode: string) {

  return `/rooms/${encodeURIComponent(
    roomCode
  )}/game`;
}

export const dayService = {

  getDayState(

    roomCode: string,

    sessionToken: string

  ): Promise<DayActionState> {

    return request<DayActionState>(

      `${gamePath(roomCode)}/day`,

      sessionToken
    );
  },

  confirmDayResults(

    roomCode: string,

    sessionToken: string,

    data: ConfirmDayRequest

  ): Promise<DayActionState> {

    return request<DayActionState>(

      `${gamePath(roomCode)}/day/confirm`,

      sessionToken,

      'POST',

      data
    );
  },

  setDiscussionSkipVote(

    roomCode: string,

    sessionToken: string,

    data: DiscussionSkipRequest

  ): Promise<DayActionState> {

    return request<DayActionState>(

      `${gamePath(roomCode)}/day/discussion-skip`,

      sessionToken,

      'POST',

      data
    );
  },

  submitVote(

    roomCode: string,

    sessionToken: string,

    data: DayVoteRequest

  ): Promise<DayActionState> {

    return request<DayActionState>(

      `${gamePath(roomCode)}/day/vote`,

      sessionToken,

      'POST',

      data
    );
  },

  getVoteResult(

    roomCode: string,

    sessionToken: string

  ): Promise<VoteResult> {

    return request<VoteResult>(

      `${gamePath(roomCode)}/day/vote-result`,

      sessionToken
    );
  },

  getGameResult(

    roomCode: string,

    sessionToken: string

  ): Promise<GameResult> {

    return request<GameResult>(

      `${gamePath(roomCode)}/result`,

      sessionToken
    );
  },
};