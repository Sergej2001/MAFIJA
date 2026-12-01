import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { useDepartureRetry } from '../hooks/useDepartureRetry';
import { useRoomWebSocket } from '../hooks/useRoomWebSocket';
import type { SessionLoss } from '../hooks/useRoomWebSocket';
import {
  enqueueDeparture,
  loadStoredSession,
  removeStoredSession,
  saveStoredSession,
  toStoredSession,
} from '../services/sessionStorage';
import { cancelSessionRequests } from '../services/sessionRequests';
import type { StoredSession } from '../services/sessionStorage';
import type { GameState, PrivateRole } from '../types/game';
import type { RoomSession, SessionSnapshot } from '../types/room';

type RoomContextType = {
  session: RoomSession | null;
  game: GameState | null;
  privateRole: PrivateRole | null;
  clockOffset: number;
  restoring: boolean;
  storageError: boolean;
  sessionLoss: SessionLoss | null;
  connectionError: boolean;
  refreshVersion: number;
  refreshRoom: () => void;
  retryRestore: () => void;
  dismissSessionLoss: () => void;
  beginSession: (session: RoomSession) => Promise<void>;
  leaveGame: (gameId: string, expectedToken: string) => Promise<void>;
  clearSession: (expectedToken?: string) => void;
};

const RoomContext = createContext<RoomContextType | undefined>(undefined);

export function RoomProvider({ children }: { children: ReactNode }) {
  const credentialsRef = useRef<StoredSession | null>(null);
  const departureInProgress = useRef(false);
  const retryDepartures = useDepartureRetry();
  const identityVersion = useRef(0);
  const [credentials, setCredentials] = useState<StoredSession | null>(null);
  const [snapshot, setSnapshot] = useState<SessionSnapshot | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [loadingStorage, setLoadingStorage] = useState(true);
  const [storageError, setStorageError] = useState(false);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [sessionLoss, setSessionLoss] = useState<SessionLoss | null>(null);

  useEffect(() => {
    let active = true;
    const version = identityVersion.current;
    async function restore() {
      try {
        const stored = await loadStoredSession();
        if (!active || version !== identityVersion.current) return;

        credentialsRef.current = stored;
        setCredentials(stored);
        setStorageError(false);
      } catch {
        if (active && version === identityVersion.current) setStorageError(true);
      } finally {
        if (active && version === identityVersion.current) setLoadingStorage(false);
      }
    }

    void restore();
    return () => { active = false; };
  }, [restoreAttempt]);

  const clearSession = useCallback((expectedToken?: string) => {
    if (expectedToken && credentialsRef.current?.sessionToken !== expectedToken) return;
    const version = ++identityVersion.current;
    cancelSessionRequests(credentialsRef.current?.sessionToken);
    credentialsRef.current = null;
    setCredentials(null);
    setSnapshot(null);
    setLoadingStorage(false);
    setStorageError(false);
    setSessionLoss(null);
    void removeStoredSession().catch(() => {
      if (version === identityVersion.current) setStorageError(true);
    });
  }, []);

  async function beginSession(session: RoomSession) {
    const version = ++identityVersion.current;
    const stored = toStoredSession(session);
    credentialsRef.current = stored;
    setCredentials(stored);
    setSnapshot({ room: session.room, playerId: session.playerId, game: null, privateRole: null });
    setClockOffset(0);
    setLoadingStorage(false);
    setStorageError(false);
    setSessionLoss(null);
    await saveStoredSession(stored).catch(() => {
      if (version === identityVersion.current) setStorageError(true);
    });
  }

  const applySnapshot = useCallback((identity: StoredSession, data: SessionSnapshot, startedAt: number) => {
    if (credentialsRef.current !== identity) return;

    if (data.game) {
      setClockOffset(Date.parse(data.game.serverTime) - (startedAt + Date.now()) / 2);
    }
    setSnapshot(data);
  }, []);

  const loseSession = useCallback((identity: StoredSession, reason: SessionLoss) => {
    if (credentialsRef.current !== identity) return;
    clearSession();
    setSessionLoss(reason);
  }, [clearSession]);

  async function leaveGame(gameId: string, expectedToken: string) {
    const identity = credentialsRef.current;
    if (!identity || identity.sessionToken !== expectedToken || departureInProgress.current) return;
    departureInProgress.current = true;
    try {
      await enqueueDeparture({ roomCode: identity.roomCode, sessionToken: expectedToken, gameId });
      clearSession(expectedToken);
      retryDepartures();
    } finally {
      departureInProgress.current = false;
    }
  }

  const connection = useRoomWebSocket(credentials, applySnapshot, retryDepartures, loseSession);
  const session = credentials && snapshot
    ? { room: snapshot.room, cinemaControllerActive: snapshot.cinemaControllerActive, playerId: snapshot.playerId, sessionToken: credentials.sessionToken }
    : null;

  function retryRestore() {
    if (credentialsRef.current) {
      connection.refreshRoom();
      return;
    }

    setLoadingStorage(true);
    setStorageError(false);
    setRestoreAttempt(attempt => attempt + 1);
  }

  return (
    <RoomContext.Provider value={{
      session,
      game: snapshot?.game ?? null,
      privateRole: snapshot?.privateRole ?? null,
      clockOffset,
      restoring: loadingStorage || (credentials !== null && snapshot === null),
      storageError,
      sessionLoss,
      ...connection,
      retryRestore,
      dismissSessionLoss: () => setSessionLoss(null),
      beginSession,
      leaveGame,
      clearSession,
    }}>
      {children}
    </RoomContext.Provider>
  );
}

export function useRoom() {
  const context = useContext(RoomContext);
  if (!context) throw new Error('useRoom must be used within RoomProvider');
  return context;
}
