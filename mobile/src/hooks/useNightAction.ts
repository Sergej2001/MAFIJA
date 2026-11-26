import {
  useEffect,
  useRef,
  useState,
} from 'react';

import { roomService } from '../services/roomService';

import type {
  NightActionState,
} from '../types/night';

export function useNightAction(
  roomCode: string,
  sessionToken: string
) {

  const [state, setState] =
    useState<NightActionState | null>(null);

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

  const submittingRef = useRef(false);

  const requestVersion = useRef(0);

  useEffect(() => {

    let active = true;

    let timer:
      ReturnType<typeof setTimeout>;

    async function load() {

      const version =
        ++requestVersion.current;

      try {

        if (submittingRef.current) {
          return;
        }

        const requestStartedAt = Date.now();

        const data =
          await roomService.getNightAction(
            roomCode,
            sessionToken
          );

        if (
          !active ||
          version !== requestVersion.current
        ) {
          return;
        }

        const receivedAt = Date.now();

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
    refreshKey,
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

  async function submit(
    targetId: string
  ) {

    if (
      !state?.canAct ||
      !state.actionType ||
      remainingSeconds <= 0 ||
      submittingRef.current
    ) {
      return;
    }

    const targetAvailable =
      state.availableTargets.some(
        target => target.id === targetId
      );

    if (!targetAvailable) {
      return;
    }

    submittingRef.current = true;

    requestVersion.current++;

    setSubmitting(true);

    try {

      const requestStartedAt = Date.now();

      const data =
        await roomService.submitNightAction(
          roomCode,
          sessionToken,
          {
            actionType: state.actionType,

            targetId,

            round: state.round,

            mafiaVotingRound:
              state.mafiaVotingRound,
          }
        );

      const receivedAt = Date.now();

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

      setError(error);

    } finally {

      submittingRef.current = false;

      setSubmitting(false);

      setRefreshKey(
        previous => previous + 1
      );
    }
  }

  function refresh() {

    setRefreshKey(
      previous => previous + 1
    );
  }

  return {
    state,
    error,
    submitting,
    remainingSeconds,
    submit,
    refresh,
  };
}