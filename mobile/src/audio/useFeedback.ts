import * as Haptics from 'expo-haptics';
import { usePathname } from 'expo-router';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { allowsLocalFeedback, createEffectTimeline, effectAssets, hapticFor } from './effects';
import type { Effect, Haptic } from './effects';
import type { AudioManager } from './manager';
import type { AudioStatus } from './roomAudioApi';
import { useRoom } from '../stores/RoomContext';

const nativeImpact = {
  soft: Haptics.ImpactFeedbackStyle.Soft, light: Haptics.ImpactFeedbackStyle.Light,
  medium: Haptics.ImpactFeedbackStyle.Medium, heavy: Haptics.ImpactFeedbackStyle.Heavy,
};
const androidImpact = {
  soft: Haptics.AndroidHaptics.Keyboard_Tap, light: Haptics.AndroidHaptics.Segment_Tick,
  medium: Haptics.AndroidHaptics.Confirm, heavy: Haptics.AndroidHaptics.Long_Press,
};

function impact(level: keyof typeof nativeImpact) {
  const result = Platform.OS === 'android'
    ? Haptics.performAndroidHapticsAsync(androidImpact[level])
    : Haptics.impactAsync(nativeImpact[level]);
  void result.catch(() => {});
}

function foreground() {
  return (AppState.currentState == null || AppState.currentState === 'active')
    && (typeof document === 'undefined' || !document.hidden);
}

export function useFeedback(manager: AudioManager, vibration: boolean, status: AudioStatus | null, ready: boolean) {
  const path = usePathname();
  const { game, session, clockOffset, connectionError, sessionLoss } = useRoom();
  const phase = game?.phase;
  const context = session ? `${session.room.id}/${session.room.gameId}` : 'outside';
  const runtime = useRef({ path, phase, context, vibration, connectionError, ready });
  const last = useRef(0);
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const timeline = useRef(createEffectTimeline());
  const previousPath = useRef(path);
  const revealFromLobby = useRef<string | null>(null);
  const roomId = session?.room.id ?? null;
  const waiting = session?.room.status === 'WAITING';
  const roomEntry = useRef<'roomCreated' | 'confirm' | null>(null);

  useLayoutEffect(() => {
    runtime.current = { path, phase, context, vibration, connectionError, ready };
    if (phase === 'NIGHT') manager.stop('SOUND_EFFECTS');
    if (waiting) revealFromLobby.current = roomId;
    else if (roomId !== revealFromLobby.current || (phase && phase !== 'ROLE_REVEAL')) revealFromLobby.current = null;
  }, [path, phase, context, vibration, connectionError, manager, roomId, waiting, ready]);

  useEffect(() => () => {
    clearTimeout(pending.current);
  }, [context, path, phase, vibration]);

  function tap(pattern: Haptic) {
    if (!runtime.current.vibration || !foreground()) return;
    clearTimeout(pending.current);
    if (pattern !== 'error' && pattern !== 'finish') {
      impact(pattern);
      return;
    }
    const origin = runtime.current;
    const level = pattern === 'error' ? 'light' : 'heavy';
    impact(level);
    pending.current = setTimeout(() => {
      const now = runtime.current;
      if (now.context === origin.context && now.phase === origin.phase && now.path === origin.path
        && now.vibration && foreground()) impact(level);
    }, pattern === 'error' ? 85 : 125);
  }

  function feedback(event: Effect) {
    const state = runtime.current;
    if (!state.ready || !foreground() || (state.path === '/game' && state.connectionError)
      || !allowsLocalFeedback(state.path, state.phase, event)) return;
    if (event === 'reveal') {
      if (!roomId || revealFromLobby.current !== roomId) return;
      revealFromLobby.current = null;
    }
    const now = performance.now();
    if (now - last.current < 70 && event === 'click') return;
    last.current = now;
    const haptic = hapticFor[event];
    if (haptic) tap(haptic);
    const canStart = () => runtime.current.ready && foreground() && runtime.current.context === state.context
      && runtime.current.path === state.path
      && (state.path !== '/game' || !runtime.current.connectionError)
      && allowsLocalFeedback(runtime.current.path, runtime.current.phase, event);
    const play = (next: Effect, onFinish?: () => void) =>
      manager.play('SOUND_EFFECTS', effectAssets[next], { level: 0.36, canStart, onFinish });
    if (event === 'reveal') {
      const finish = () => { if (canStart()) void play('reveal'); };
      void play('flip', finish).then(started => { if (!started) finish(); });
    } else {
      void play(event);
    }
  }

  useEffect(() => {
    const from = previousPath.current;
    previousPath.current = path;
    if (from === path) return;
    const menu = (route: string) => route === '/settings' || route === '/rules';
    if (from === '/' && menu(path)) feedback('menuOpen');
    if (menu(from) && path === '/') feedback('menuClose');
    if (path === '/lobby' && roomEntry.current) {
      const event = roomEntry.current;
      roomEntry.current = null;
      feedback(event);
    }
    // Route transitions are independent of preference rerenders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  useEffect(() => {
    if (path !== '/game' || !status || connectionError || !foreground()) {
      timeline.current.reset();
      return;
    }
    if (status.scene.phase !== phase) return;
    const events = timeline.current.observe(status.contextId, status.scene, []);
    const pattern = events.includes('gameOver') ? 'finish' : events.includes('eliminated') ? 'heavy'
      : events.map(event => hapticFor[event]).find(Boolean);
    if (pattern) tap(pattern);
    if (phase !== 'VOTING') return;
    const timer = setInterval(() => {
      if (!foreground() || runtime.current.phase !== 'VOTING' || runtime.current.connectionError) {
        timeline.current.reset();
        return;
      }
      if (timeline.current.tick(Date.now() + clockOffset).votingPulse) tap('light');
    }, 100);
    return () => clearInterval(timer);
  }, [path, status, connectionError, phase, clockOffset]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        clearTimeout(pending.current);
        timeline.current.reset();
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (sessionLoss) feedback('notice');
    // This cue belongs to the session loss, independent of other rerenders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionLoss]);

  return {
    feedback,
    markRoomEntry: (event: 'roomCreated' | 'confirm') => { if (runtime.current.ready) roomEntry.current = event; },
    vibrate: () => tap('medium'),
  };
}
