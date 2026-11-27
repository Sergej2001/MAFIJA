import {
  useEffect,
  useRef,
  useState,
} from 'react';

import { isValidJournalistPair } from '../services/journalistTargets';
import { submitNightChoices } from '../services/nightSubmission';
import type { NightSubmissionStatus } from '../services/nightSubmission';
import { ApiError } from '../services/roomService';

import {
  parallelNightService,
} from '../services/parallelNightService';

import { useRoom } from '../stores/RoomContext';

import type {
  ParallelNightState,
  ParallelNightActionType,
} from '../types/parallelNight';

export interface NightChoice {

  actionType: ParallelNightActionType;

  targetId: string | null;

  secondTargetId?: string;
}

export function useParallelNight(

  roomCode: string,

  sessionToken: string,
  gameId: string

) {

  const { game, refreshVersion } = useRoom();
  const expectedRound = game?.round;

  const [state, setState] =
    useState<ParallelNightState | null>(null);

  const [submission, setSubmission] = useState<{
    choices: NightChoice[];
    statuses: NightSubmissionStatus[];
    mafiaVotingRound: number;
  } | null>(null);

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

  const [transitioning, setTransitioning] =
    useState(false);

  const busyRef = useRef(false);

  const mountedRef = useRef(false);

  const versionRef = useRef(0);

  useEffect(() => {

    mountedRef.current = true;

    function invalidateRequests() {

      versionRef.current++;
    }

    return () => {

      mountedRef.current = false;

      invalidateRequests();
    };

  }, [roomCode, sessionToken, gameId]);

  function applyState(

    data: ParallelNightState,

    startedAt: number

  ) {

    const receivedAt = Date.now();

    const latency =
      (receivedAt - startedAt) / 2;

    setClockOffset(

      Date.parse(data.serverTime) +

      latency -

      receivedAt
    );

    setNow(receivedAt);

    setState(data);

    setTransitioning(false);
  }

  useEffect(() => {

    let active = true;

    let timer:
      ReturnType<typeof setTimeout>;

    async function load() {

      try {

        if (busyRef.current) {

          return;
        }

        const version =
          ++versionRef.current;

        const startedAt = Date.now();

        try {

          const data =
            await parallelNightService.getState(

              roomCode,

              sessionToken
            );

          if (
            !active ||
            version !== versionRef.current ||
            data.gameId !== gameId ||
            data.round !== expectedRound
          ) {

            return;
          }

          applyState(
            data,
            startedAt
          );

          setError(null);

        } catch (error) {

          if (
            !active ||
            version !== versionRef.current
          ) {

            return;
          }

          if (
            error instanceof ApiError &&
            error.status === 409
          ) {

            setTransitioning(true);

            setError(null);

          } else {

            setError(error);
          }
        }

      } finally {

        if (active) {

          timer = setTimeout(
            load,
            750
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

  async function submitChoices(

    choices: NightChoice[]

  ): Promise<boolean> {

    if (

      !state?.canAct ||

      !state.alive ||

      remainingSeconds <= 0 ||

      busyRef.current ||

      transitioning

    ) {

      return false;
    }

    const valid = choices.every(choice => {
      const action = state.actions.find(action => action.actionType === choice.actionType);
      if (!action || action.locked) return false;

      if (choice.targetId === null) {
        return (choice.actionType === 'SHERIFF_ATTACK' || choice.actionType === 'REVIVE') &&
          choice.secondTargetId === undefined;
      }

      if (choice.actionType === 'COMPARE_TEAMS') {
        return choice.secondTargetId !== undefined &&
          isValidJournalistPair([choice.targetId, choice.secondTargetId], action.availableTargets);
      }

      return choice.secondTargetId === undefined &&
        action.availableTargets.some(target => target.id === choice.targetId);
    });

    if (!valid || choices.length === 0) {

      return false;
    }

    busyRef.current = true;

    const version =
      ++versionRef.current;

    const round = state.round;

    const mafiaVotingRound =
      state.mafiaVotingRound;

    setSubmitting(true);

    setError(null);

    try {
      let startedAt = Date.now();
      const isCurrent = (response?: ParallelNightState) =>
        mountedRef.current && version === versionRef.current &&
        (!response || (response.gameId === gameId && response.round === round &&
          response.mafiaVotingRound === mafiaVotingRound));
      const outcome = await submitNightChoices(
        choices,
        choice => {
          startedAt = Date.now();
          return parallelNightService.submitAction(roomCode, sessionToken, {
            gameId, ...choice, round, mafiaVotingRound,
          });
        },
        isCurrent,
        response => applyState(response, startedAt),
        error => error instanceof ApiError && error.status >= 400 && error.status < 500,
      );
      if (!isCurrent()) return false;
      setSubmission({ choices, statuses: outcome.statuses, mafiaVotingRound });
      if (outcome.error && choices.length === 1) setError(outcome.error);
      return outcome.complete;

    } finally {

      busyRef.current = false;

      if (mountedRef.current) {

        setSubmitting(false);

        setRefreshKey(
          previous => previous + 1
        );
      }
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

    transitioning,

    remainingSeconds,

    submitChoices,
    submission,

    refresh,
  };
}