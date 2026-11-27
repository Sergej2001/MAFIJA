import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  WS_BASE_URL,
  WS_RECONNECT_DELAY,
} from '../constants/api';

import {
  ApiError,
  roomService,
} from '../services/roomService';

import { useRoom } from '../stores/RoomContext';

export function useRoomWebSocket() {
  const { session, setSession } = useRoom();

  const roomCode = session?.room.code;
  const playerId = session?.playerId;
  const sessionToken = session?.sessionToken;
  const gameId = session?.room.gameId;
  const latestGameId = useRef(gameId);

  useEffect(() => {
    latestGameId.current = gameId;
  }, [gameId]);

  const [connectionError, setConnectionError] =
    useState(false);

  const [connected, setConnected] =
    useState(false);

  useEffect(() => {
    if (!roomCode || !playerId || !sessionToken) return;

    const code = roomCode;

    let active = true;
    let socket: WebSocket | null = null;

    let reconnectTimer:
      ReturnType<typeof setTimeout> | undefined;

    let refreshing = false;
    let refreshPending = false;
    let refreshFailed = false;

    async function refreshRoom() {
      if (!active) return;

      if (refreshing) {
        refreshPending = true;
        return;
      }

      refreshing = true;
      const requestedGameId = latestGameId.current;

      try {
        const room =
          await roomService.getRoom(code);

        if (!active) return;

        refreshFailed = false;

        setSession((current) => {
          if (
            !current ||
            current.room.code !== code ||
            current.playerId !== playerId ||
            current.sessionToken !== sessionToken
          ) {
            return current;
          }

          // A start or reset may have updated the room during this request.
          if (
            current.room.gameId !== requestedGameId &&
            current.room.gameId !== room.gameId
          ) return current;

          const playerExists = room.players.some(
            (player) => player.id === playerId
          );

          if (!playerExists) {
            return null;
          }

          return {
            ...current,
            room,
          };
        });

        setConnectionError(
          socket?.readyState !== WebSocket.OPEN
        );
      } catch (error) {
        if (!active) return;

        refreshFailed = true;

        if (
          error instanceof ApiError &&
          error.status === 404
        ) {
          setSession((current) =>
            current?.room.code === code &&
            current.playerId === playerId &&
            current.sessionToken === sessionToken &&
            current.room.gameId === requestedGameId
              ? null
              : current
          );

          return;
        }

        setConnectionError(true);
      } finally {
        refreshing = false;

        if (active && refreshPending) {
          refreshPending = false;
          void refreshRoom();
        }
      }
    }

    function scheduleReconnect() {
      if (!active || reconnectTimer) return;

      reconnectTimer = setTimeout(() => {
        reconnectTimer = undefined;
        connect();
      }, WS_RECONNECT_DELAY);
    }

    function connect() {
      if (!active) return;

      if (
        socket?.readyState === WebSocket.OPEN ||
        socket?.readyState === WebSocket.CONNECTING
      ) {
        return;
      }

      const ws = new WebSocket(
        `${WS_BASE_URL}/ws/rooms?code=${code}`
      );

      socket = ws;

      ws.onopen = () => {
        if (!active || socket !== ws) return;

        setConnected(true);

        void refreshRoom();
      };

      ws.onmessage = (event) => {
        if (!active || socket !== ws) return;

        if (event.data === 'ROOM_UPDATED') {
          void refreshRoom();
        }
      };

      ws.onerror = () => {
        if (!active || socket !== ws) return;

        setConnectionError(true);
        setConnected(false);

        ws.close();
        scheduleReconnect();
      };

      ws.onclose = () => {
        if (!active || socket !== ws) return;

        setConnected(false);
        setConnectionError(true);

        scheduleReconnect();
      };
    }

    const appStateSubscription =
      AppState.addEventListener(
        'change',
        (state) => {
          if (state === 'active') {
            connect();
            void refreshRoom();
          }
        }
      );

    const recoveryTimer = setInterval(() => {
      if (
        refreshFailed ||
        socket?.readyState !== WebSocket.OPEN
      ) {
        connect();
        void refreshRoom();
      }
    }, 5000);

    connect();

    return () => {
      active = false;

      clearTimeout(reconnectTimer);
      clearInterval(recoveryTimer);

      appStateSubscription.remove();

      if (socket) {
        socket.onopen = null;
        socket.onmessage = null;
        socket.onerror = null;
        socket.onclose = null;

        socket.close();
      }
    };
  }, [roomCode, playerId, sessionToken, setSession]);

  return {
    connected,
    connectionError,
  };
}