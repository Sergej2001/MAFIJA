import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useAudio } from './AudioProvider';
import { useRoom } from '../stores/RoomContext';

export function useHomeMusic() {
  const { session, restoring } = useRoom();
  const { manager, ready, preferences } = useAudio();
  const path = usePathname();
  const enabled = (path === '/' || path === '/settings') && !session && !restoring && ready && preferences.MUSIC.enabled;
  useEffect(() => {
    if (!enabled) return;
    let start: ReturnType<typeof setTimeout> | undefined;
    function sync(state: string | null | undefined) {
      clearTimeout(start);
      if ((state == null || state === 'active') && (typeof document === 'undefined' || !document.hidden)) {
        start = setTimeout(() => { void manager.play('MUSIC', 'home', { loop: true, level: 0.55, fadeMs: 1500 }); }, 0);
      } else {
        manager.stop('MUSIC');
      }
    }
    sync(AppState.currentState);
    const change = AppState.addEventListener('change', sync);
    const visibility = () => sync(AppState.currentState);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', visibility);
    return () => {
      clearTimeout(start);
      manager.stop('MUSIC');
      change.remove();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', visibility);
    };
  }, [enabled, manager]);
}
