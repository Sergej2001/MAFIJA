import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { ApiError, roomService } from '../services/roomService';
import { finishDeparture, loadDepartures } from '../services/sessionStorage';

export function useDepartureRetry() {
  const wakeRef = useRef<() => void>(() => {});

  useEffect(() => {
    let foreground = AppState.currentState == null || AppState.currentState === 'active';
    let stopped = false;
    let running: AbortController | undefined;
    let requested = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let delay = 2000;

    async function retry() {
      if (stopped || !foreground) return;
      clearTimeout(timer);
      if (running) {
        requested = true;
        return;
      }

      const job = new AbortController();
      running = job;
      let transientFailure = false;
      try {
        for (const item of await loadDepartures()) {
          if (job.signal.aborted) break;
          try {
            await roomService.leaveGame(item.roomCode, item.sessionToken, item.gameId, job.signal);
          } catch (error) {
            if (job.signal.aborted) break;
            if (!(error instanceof ApiError && [400, 401, 404, 409].includes(error.status))) {
              transientFailure = true;
              continue;
            }
          }
          await finishDeparture(item);
        }
      } catch {
        transientFailure = true;
      } finally {
        running = undefined;
        if (!stopped && foreground) {
          if (requested) {
            requested = false;
            void retry();
          } else if (transientFailure) {
            timer = setTimeout(retry, delay);
            delay = Math.min(delay * 2, 30000);
          } else {
            delay = 2000;
          }
        }
      }
    }

    wakeRef.current = () => { void retry(); };
    const subscription = AppState.addEventListener('change', state => {
      foreground = state === 'active';
      if (foreground) {
        delay = 2000;
        void retry();
      } else {
        clearTimeout(timer);
        running?.abort();
      }
    });
    void retry();

    return () => {
      stopped = true;
      clearTimeout(timer);
      running?.abort();
      subscription.remove();
      wakeRef.current = () => {};
    };
  }, []);

  return useCallback(() => wakeRef.current(), []);
}
