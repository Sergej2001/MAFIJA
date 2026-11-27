import {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  dayService,
} from '../services/dayService';

import { useRoom } from '../stores/RoomContext';

import type {
  DayActionState,
} from '../types/day';

export function useDayAction(
  roomCode: string,
  sessionToken: string,
  gameId: string
) {

  const { game, refreshVersion } = useRoom();
  const expectedRound = game?.round;

  const expectedPhase = game?.phase;

  const [state, setState] =
    useState<DayActionState | null>(null);

  const [error, setError] =
    useState<unknown>(null);

  const [submitting, setSubmitting] =
    useState(false);

  const [clockOffset, setClockOffset] =
    useState(0);

  const [now, setNow] =
    useState(() => Date.now());

  const [refreshKey, setRefreshKey] =
    useState(0);

  const submittingRef =
    useRef(false);

  const requestVersion =
    useRef(0);

  const mountedRef =
    useRef(false);

  useEffect(() => {

    mountedRef.current = true;

    function invalidateRequests() {

      requestVersion.current++;
    }

    return () => {

      mountedRef.current = false;

      invalidateRequests();
    };

  }, [roomCode, sessionToken, gameId]);

  useEffect(() => {

    let active = true;

    let timer:
      ReturnType<typeof setTimeout>;

    async function load() {

      try {

        if (submittingRef.current) {

          return;
        }

        const version =
          ++requestVersion.current;

        const requestStartedAt =
          Date.now();

        try {

          const data =
            await dayService.getDayState(
              roomCode,
              sessionToken
            );

          if (
            !active ||
            version !== requestVersion.current ||
            data.gameId !== gameId ||
            data.round !== expectedRound ||
            data.phase !== expectedPhase
          ) {

            return;
          }

          const receivedAt =
            Date.now();

          const estimatedLatency =
            (receivedAt - requestStartedAt) / 2;

          setClockOffset(
            Date.parse(data.serverTime) +
            estimatedLatency -
            receivedAt
          );

          setNow(receivedAt);

          setState(data);

          setError(null);

        } catch (error) {

          if (
            active &&
            version === requestVersion.current
          ) {

            setError(error);
          }
        }

      } finally {

        if (active) {

          timer = setTimeout(
            load,
            1000
          );
        }
      }
    }

    void load();

    return () => {

      active = false;

      clearTimeout(timer);
    };

  }, [
    roomCode,
    sessionToken,
    gameId,
    refreshKey,
    refreshVersion,
    expectedRound,
    expectedPhase,
  ]);

  useEffect(() => {

    const timer = setInterval(() => {

      setNow(Date.now());

    }, 200);

    return () => clearInterval(timer);

  }, []);

  const remainingSeconds =
    state?.deadline

      ? Math.max(
          0,
          Math.ceil(
            (
              Date.parse(state.deadline) -
              (now + clockOffset)
            ) / 1000
          )
        )

      : 0;

  async function performAction(
    action: () => Promise<DayActionState>
  ) {

    if (submittingRef.current) {

      return;
    }

    submittingRef.current = true;

    const version =
      ++requestVersion.current;

    setSubmitting(true);

    setError(null);

    try {

      const requestStartedAt =
        Date.now();

      const data =
        await action();

      if (
        !mountedRef.current ||
        version !== requestVersion.current ||
        data.gameId !== gameId ||
        data.round !== expectedRound
      ) {

        return;
      }

      const receivedAt =
        Date.now();

      const estimatedLatency =
        (receivedAt - requestStartedAt) / 2;

      setClockOffset(
        Date.parse(data.serverTime) +
        estimatedLatency -
        receivedAt
      );

      setNow(receivedAt);

      setState(data);

    } catch (error) {

      if (
        mountedRef.current &&
        version === requestVersion.current
      ) {

        setError(error);
      }

    } finally {

      submittingRef.current = false;

      if (mountedRef.current) {

        setSubmitting(false);

        setRefreshKey(
          previous => previous + 1
        );
      }
    }
  }

  async function confirmResults() {

    if (
      !state?.canConfirm ||
      state.phase !== 'DAY_RESULTS' ||
      remainingSeconds <= 0 ||
      submittingRef.current
    ) {

      return;
    }

    const round = state.round;

    await performAction(() =>

      dayService.confirmDayResults(
        roomCode,
        sessionToken,
        { gameId, round }
      )
    );
  }

  async function toggleDiscussionSkipVote() {

    if (
      !state?.canVoteToSkipDiscussion ||
      state.phase !== 'DISCUSSION' ||
      !state.alive ||
      !state.gameId ||
      remainingSeconds <= 0 ||
      submittingRef.current
    ) {

      return;
    }

    const round = state.round;

    const skip =
      !state.votedToSkipDiscussion;

    await performAction(() =>

      dayService.setDiscussionSkipVote(
        roomCode,
        sessionToken,
        {
          gameId,
          round,
          skip,
        }
      )
    );
  }

  async function submitVote(
    targetId: string | null
  ) {

    if (
      !state?.canVote ||
      state.phase !== 'VOTING' ||
      remainingSeconds <= 0 ||
      submittingRef.current
    ) {

      return;
    }

    const skip =
      targetId === null;

    if (!skip) {

      const validTarget =
        state.availableTargets.some(
          target =>
            target.id === targetId
        );

      if (!validTarget) {

        return;
      }
    }

    const round = state.round;

    await performAction(() =>

      dayService.submitVote(
        roomCode,
        sessionToken,
        {
          gameId,
          round,
          targetId,
          skip,
        }
      )
    );
  }

  function refresh() {

    setRefreshKey(
      previous => previous + 1
    );
  }

  const minutes =
    Math.floor(remainingSeconds / 60);

  const seconds =
    remainingSeconds % 60;

  const formattedTime =
    `${String(minutes).padStart(2, '0')}:` +
    `${String(seconds).padStart(2, '0')}`;

  return {
    state,
    error,
    submitting,
    remainingSeconds,
    formattedTime,
    confirmResults,
    toggleDiscussionSkipVote,
    submitVote,
    refresh,
  };
}