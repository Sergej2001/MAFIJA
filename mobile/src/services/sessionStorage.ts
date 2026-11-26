import * as SecureStore from 'expo-secure-store';

import type { RoomSession } from '../types/room';

const SESSION_KEY = 'mafija.player.session';

export interface StoredSession {
  roomCode: string;
  playerId: string;
  sessionToken: string;
}

export async function loadStoredSession():
  Promise<StoredSession | null> {

  const value =
    await SecureStore.getItemAsync(SESSION_KEY);

  if (!value) {
    return null;
  }

  let data: StoredSession;

  try {
    data = JSON.parse(value);
  } catch {
    await removeStoredSession();
    return null;
  }

  if (
    !data ||
    typeof data.roomCode !== 'string' ||
    typeof data.playerId !== 'string' ||
    typeof data.sessionToken !== 'string' ||
    !data.roomCode ||
    !data.playerId ||
    !data.sessionToken
  ) {
    await removeStoredSession();
    return null;
  }

  return data;
}

export async function saveStoredSession(
  session: StoredSession
): Promise<void> {

  await SecureStore.setItemAsync(
    SESSION_KEY,
    JSON.stringify(session)
  );
}

export async function removeStoredSession():
  Promise<void> {

  await SecureStore.deleteItemAsync(SESSION_KEY);
}

export function toStoredSession(
  session: RoomSession
): StoredSession {

  return {
    roomCode: session.room.code,
    playerId: session.playerId,
    sessionToken: session.sessionToken,
  };
}