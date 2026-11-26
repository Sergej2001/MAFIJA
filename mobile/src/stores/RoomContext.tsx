import {
  createContext,
  useContext,
  useState,
} from 'react';

import type {
  ReactNode,
  Dispatch,
  SetStateAction,
} from 'react';

import type {
  Room,
  RoomSession,
} from '../types/room';

type RoomContextType = {
  session: RoomSession | null;
  setSession: Dispatch<
    SetStateAction<RoomSession | null>
  >;
  updateRoom: (room: Room) => void;
  clearSession: () => void;
};

const RoomContext =
  createContext<RoomContextType | undefined>(
    undefined
  );

export function RoomProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [session, setSession] =
    useState<RoomSession | null>(null);

  function updateRoom(room: Room) {
    setSession((current) => {
      if (!current || current.room.code !== room.code) {
        return current;
      }

      return {
        ...current,
        room,
      };
    });
  }

  function clearSession() {
    setSession(null);
  }

  return (
    <RoomContext.Provider
      value={{
        session,
        setSession,
        updateRoom,
        clearSession,
      }}
    >
      {children}
    </RoomContext.Provider>
  );
}

export function useRoom() {
  const context = useContext(RoomContext);

  if (!context) {
    throw new Error(
      'useRoom must be used within RoomProvider'
    );
  }

  return context;
}