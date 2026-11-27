import * as SecureStore from 'expo-secure-store';

import type { RoomSession } from '../types/room';

const SESSION_KEY = 'mafija.player.session';
let pendingOperation: Promise<unknown> = Promise.resolve();

function runInOrder<T>(operation: () => Promise<T>): Promise<T> {
  const result = pendingOperation.then(operation);
  pendingOperation = result.catch(() => {});
  return result;
}

export interface StoredSession {
  roomCode: string;
  playerId: string;
  sessionToken: string;
}

export function loadStoredSession(): Promise<StoredSession | null> {
  return runInOrder(async () => {
    const value = await SecureStore.getItemAsync(SESSION_KEY);
    if (!value) return null;

    let data: StoredSession | null = null;
    try {
      data = JSON.parse(value);
    } catch {
      // A corrupted entry cannot be used to authenticate.
    }

    if (
      typeof data?.roomCode !== 'string' ||
      !/^\d{6}$/.test(data.roomCode) ||
      typeof data.playerId !== 'string' ||
      !data.playerId ||
      typeof data.sessionToken !== 'string' ||
      !data.sessionToken
    ) {
      await SecureStore.deleteItemAsync(SESSION_KEY);
      return null;
    }

    return data;
  });
}

export function saveStoredSession(session: StoredSession): Promise<void> {
  return runInOrder(() => SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session)));
}

export function removeStoredSession(): Promise<void> {
  return runInOrder(() => SecureStore.deleteItemAsync(SESSION_KEY));
}

export function toStoredSession(session: RoomSession): StoredSession {
  return {
    roomCode: session.room.code,
    playerId: session.playerId,
    sessionToken: session.sessionToken,
  };
}
