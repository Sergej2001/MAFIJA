import { useEffect, useState } from 'react';

import { roomService } from '../services/roomService';
import { useRoom } from '../stores/RoomContext';

export function useRoomPolling() {
  const { session, setSession } = useRoom();

  const roomCode = session?.room.code;
  const playerId = session?.playerId;

  const [connectionError, setConnectionError] =
    useState(false);

  useEffect(() => {
    if (!roomCode || !playerId) return;

    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    async function refreshRoom() {
      try {
        const room = await roomService.getRoom(roomCode!);

        if (!active) return;

        setSession((current) => {
          if (
            !current ||
            current.room.code !== roomCode ||
            current.playerId !== playerId
          ) {
            return current;
          }

          return {
            ...current,
            room,
          };
        });

        setConnectionError(false);
      } catch {
        if (active) {
          setConnectionError(true);
        }
      } finally {
        if (active) {
          timer = setTimeout(refreshRoom, 2000);
        }
      }
    }

    void refreshRoom();

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [roomCode, playerId, setSession]);

  return { connectionError };
}