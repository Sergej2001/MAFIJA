import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { useRoom } from '../stores/RoomContext';
import { narrationAssets } from './narrationAssets';
import { effectCatalog } from './effectCatalog';
import { soundtrack } from './soundtrack';
import { expoAudioAdapter } from './expoAdapter';
import { tracePublicAudio } from './lease';
import { AudioManager } from './manager';
import { createPreferenceStore, preferenceStorage, publicPreferences } from './preferences';
import { useRoomAudio } from './useRoomAudio';
import { useFeedback } from './useFeedback';
import type { Effect } from './effects';
import type { Preferences } from './preferences';

export const AUDIO_PILOT_ENABLED = __DEV__ && process.env.EXPO_PUBLIC_AUDIO_PILOT === '1';

const transferPilotSupported = __DEV__ && process.env.EXPO_PUBLIC_AUDIO_SCENES === '1' && Platform.OS === 'ios';

const preferenceStore = createPreferenceStore(preferenceStorage(AsyncStorage));
const AudioContext = createContext<{
  manager: AudioManager;
  roomAudio: ReturnType<typeof useRoomAudio>;
  transferPilotSupported: boolean;
  preferences: Preferences;
  ready: boolean;
  storageError: boolean;
  update(change: (current: Preferences) => Preferences): void;
  loadPreferences(): Promise<void>;
  vibrate(): void;
  feedback(event: Effect): void;
  markRoomEntry(event: 'roomCreated' | 'confirm'): void;
} | null>(null);

export function AudioProvider({ children }: { children: ReactNode }) {
  const { session, clockOffset } = useRoom();
  const { preferences, ready, storageError } = useSyncExternalStore(
    preferenceStore.subscribe, preferenceStore.getSnapshot, preferenceStore.getSnapshot,
  );
  const [manager] = useState(() => new AudioManager(
    expoAudioAdapter,
    // Metro can discard the pilot catalog when compiling production bundles.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    { ...soundtrack, ...effectCatalog, ...(AUDIO_PILOT_ENABLED ? require('./pilotCatalog').pilotCatalog : {}) },
    preferenceStore.getSnapshot().preferences,
  ));
  const [publicManager] = useState(() => new AudioManager(
    expoAudioAdapter,
    { ...soundtrack, ...effectCatalog, ...narrationAssets },
    preferenceStore.getSnapshot().preferences, undefined, tracePublicAudio,
  ));
  const roomAudio = useRoomAudio(session, publicManager, manager, ready && transferPilotSupported, clockOffset);
  const feedback = useFeedback(manager, ready && preferences.vibration, roomAudio.status, ready);
  const identity = session?.sessionToken;
  const room = session?.room.id;
  const game = session?.room.gameId;

  useLayoutEffect(() => {
    // Identity is used in memory only. It is never persisted by the audio system.
    manager.setScope(identity ? JSON.stringify([identity, room, game]) : 'menu');
    return () => manager.setScope(null);
  }, [manager, identity, room, game]);

  const mix = roomAudio.status?.cinema?.mix;
  useLayoutEffect(() => { manager.setPreferences(preferences); }, [manager, preferences]);
  useLayoutEffect(() => {
    publicManager.setPreferences(publicPreferences(preferences, mix));
  }, [publicManager, preferences, mix]);

  useEffect(() => {
    void preferenceStore.load();
    const sync = (state: string | null | undefined) => manager.setActive(
      (state == null || state === 'active') && (typeof document === 'undefined' || !document.hidden),
    );
    sync(AppState.currentState);
    const subscription = AppState.addEventListener('change', sync);
    const handleVisibility = () => sync(document.hidden ? 'background' : AppState.currentState);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      subscription.remove();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', handleVisibility);
      manager.stopAll();
    };
  }, [manager]);

  return (
    <AudioContext.Provider value={{
      manager, roomAudio, transferPilotSupported, preferences, ready, storageError,
      update: preferenceStore.update, loadPreferences: preferenceStore.load,
      ...feedback,
    }}>
      {children}
    </AudioContext.Provider>
  );
}

export function useOptionalAudio() { return useContext(AudioContext); }

export function useAudio() {
  const audio = useOptionalAudio();
  if (!audio) throw new Error('AudioProvider is required');
  return audio;
}
