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

    const departures = await readDepartures();
    return departures.some(item => item.sessionToken === data.sessionToken) ? null : data;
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

const DEPARTURES_KEY = 'mafija.player.departures';

export type PendingDeparture = Pick<StoredSession, 'roomCode' | 'sessionToken'> & {
  gameId: string;
};

async function readDepartures(): Promise<PendingDeparture[]> {
  const value = await SecureStore.getItemAsync(DEPARTURES_KEY);
  return value ? JSON.parse(value) : [];
}

export function enqueueDeparture(departure: PendingDeparture): Promise<void> {
  return runInOrder(async () => {
    const pending = await readDepartures();
    if (pending.some(item => item.sessionToken === departure.sessionToken)) return;
    await SecureStore.setItemAsync(DEPARTURES_KEY, JSON.stringify([...pending, departure]));
  });
}

export function loadDepartures(): Promise<PendingDeparture[]> {
  return runInOrder(readDepartures);
}

export function finishDeparture(departure: PendingDeparture): Promise<void> {
  return runInOrder(async () => {
    const pending = await readDepartures();
    const session = await SecureStore.getItemAsync(SESSION_KEY);
    // Clear the matching session first, so a restart cannot restore it after an acknowledgement.
    if (session && JSON.parse(session).sessionToken === departure.sessionToken) {
      await SecureStore.deleteItemAsync(SESSION_KEY);
    }
    const remaining = pending.filter(item => item.sessionToken !== departure.sessionToken);
    if (remaining.length) {
      await SecureStore.setItemAsync(DEPARTURES_KEY, JSON.stringify(remaining));
    } else {
      await SecureStore.deleteItemAsync(DEPARTURES_KEY);
    }
  });
}
