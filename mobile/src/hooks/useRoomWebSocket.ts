import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { WS_BASE_URL, WS_RECONNECT_DELAY } from '../constants/api';
import { createRoomRefreshQueue } from '../services/roomRefreshQueue';
import { ApiError, roomService } from '../services/roomService';
import type { StoredSession } from '../services/sessionStorage';
import type { SessionSnapshot } from '../types/room';

export type SessionLoss = 'roomMissing' | 'invalidSession';

export function useRoomWebSocket(
  credentials: StoredSession | null,
  onSnapshot: (credentials: StoredSession, snapshot: SessionSnapshot, startedAt: number) => void,
  onRecovery: () => void,
  onSessionLoss: (credentials: StoredSession, reason: SessionLoss) => void,
) {
  const refreshRef = useRef<() => void>(() => {});
  const [connectionError, setConnectionError] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    if (!credentials) return;

    const identity = credentials;
    let active = true;
    let foreground = AppState.currentState == null || AppState.currentState === 'active';
    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let refreshFailed = false;
    let socketDisconnected = false;
    let heartbeat: AbortController | undefined;

    function sendPresence() {
      if (!active || !foreground || heartbeat) return;
      const job = new AbortController();
      heartbeat = job;
      void roomService.sendPresence(identity.roomCode, identity.sessionToken, job.signal)
        .catch(() => {})
        .finally(() => {
          if (heartbeat === job) heartbeat = undefined;
        });
    }

    const queue = createRoomRefreshQueue(async signal => {
      const startedAt = Date.now();

      try {
        const snapshot = await roomService.getSessionSnapshot(
          identity.roomCode, identity.sessionToken, signal
        );

        if (!active || signal.aborted) return;

        if (snapshot.playerId !== identity.playerId || snapshot.room.code !== identity.roomCode) {
          queue.cancel();
          onSessionLoss(identity, 'invalidSession');
          return;
        }

        onSnapshot(identity, snapshot, startedAt);
        if (refreshFailed) {
          setRefreshVersion(version => version + 1);
          sendPresence();
          onRecovery();
        }
        refreshFailed = false;
        setConnectionError(false);
      } catch (error) {
        if (!active || signal.aborted) return;

        if (error instanceof ApiError && (error.status === 401 || error.status === 404)) {
          queue.cancel();
          onSessionLoss(identity, error.status === 404 ? 'roomMissing' : 'invalidSession');
          return;
        }

        refreshFailed = true;
        setConnectionError(true);
        closeSocket();
        scheduleReconnect();
      }
    });

    function refreshRoom(force = false) {
      if (active && foreground) void queue.refresh(force);
    }

    function closeSocket() {
      const previous = socket;
      socket = null;
      if (previous) previous.close();
    }

    function scheduleReconnect() {
      if (!active || !foreground || reconnectTimer !== undefined) return;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = undefined;
        connect();
      }, WS_RECONNECT_DELAY);
    }

    function connect() {
      if (!active || !foreground || socket) return;
      const ws = new WebSocket(`${WS_BASE_URL}/ws/rooms?code=${identity.roomCode}`);
      socket = ws;

      ws.onopen = () => {
        if (!active || socket !== ws) return;
        if (socketDisconnected) {
          socketDisconnected = false;
          sendPresence();
          onRecovery();
        }
        refreshRoom();
      };

      ws.onmessage = event => {
        if (active && socket === ws && event.data === 'ROOM_UPDATED') refreshRoom();
      };

      function disconnected() {
        if (!active || socket !== ws) return;
        closeSocket();
        socketDisconnected = true;
        if (foreground) {
          setConnectionError(true);
          scheduleReconnect();
        }
      }

      ws.onerror = disconnected;
      ws.onclose = disconnected;
    }

    refreshRef.current = () => { refreshRoom(true); };

    const subscription = AppState.addEventListener('change', state => {
      const wasForeground = foreground;
      foreground = state === 'active';

      if (!foreground) {
        queue.cancel();
        heartbeat?.abort();
        heartbeat = undefined;
        closeSocket();
        return;
      }

      if (!wasForeground) {
        setRefreshVersion(version => version + 1);
        refreshRoom(true);
        sendPresence();
        connect();
      }
    });

    // Poll even while the socket looks healthy, in case an update was missed.
    const fallbackTimer = setInterval(() => {
      connect();
      refreshRoom();
    }, 3000);

    const presenceTimer = setInterval(sendPresence, 10000);
    sendPresence();
    refreshRoom();
    connect();

    return () => {
      active = false;
      refreshRef.current = () => {};
      queue.cancel();
      closeSocket();
      clearTimeout(reconnectTimer);
      clearInterval(fallbackTimer);
      clearInterval(presenceTimer);
      heartbeat?.abort();
      subscription.remove();
    };
  }, [credentials, onSnapshot, onRecovery, onSessionLoss]);

  return {
    connectionError: credentials !== null && connectionError,
    refreshVersion,
    refreshRoom: () => refreshRef.current(),
  };
}
