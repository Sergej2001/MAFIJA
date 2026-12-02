import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AccessibilityInfo, AppState, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { gameTranslations } from '../../i18n/gameTranslations';
import type { Role, Team } from '../../types/game';
import { InvestigationButton } from './controls';
import { RoleCard, roleCardFrame } from './RoleCard';
import { investigation } from './theme';

const flipDuration = 1100;
const teamColors = { MAFIA: investigation.team.mafia, TOWN: investigation.team.town, NEUTRAL: investigation.team.neutral };

function useReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
      const media = window.matchMedia('(prefers-reduced-motion: reduce)');
      const update = () => setReduced(media.matches);
      update();
      if (typeof media.addEventListener !== 'function' || typeof media.removeEventListener !== 'function') return;
      media.addEventListener('change', update);
      return () => media.removeEventListener('change', update);
    }

    let live = true;
    let changed = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      changed = true;
      setReduced(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (live && !changed) setReduced(value);
    }).catch(() => {});
    return () => { live = false; subscription.remove(); };
  }, []);
  return reduced;
}

export function RoleRevealFlip({ role, team, language, opened, motionAvailable, onOpen, documentBody }: {
  role: Role; team: Team; language: 'sr' | 'en'; opened: boolean; motionAvailable: boolean;
  onOpen: () => void; documentBody: () => ReactNode;
}) {
  const { height } = useWindowDimensions();
  const maxWidth = Math.max(172, Math.min(284, (height - 340) * 0.65));
  const copy = gameTranslations[language];
  const reduced = useReducedMotion();
  const [settled, setSettled] = useState(opened);
  const requested = useRef(opened);
  const animating = useRef(false);
  const progress = useSharedValue(opened ? 1 : 0);

  const finish = useCallback(() => {
    if (!animating.current) return;
    animating.current = false;
    cancelAnimation(progress);
    progress.set(1);
    setSettled(true);
  }, [progress]);

  useEffect(() => {
    const subscription = Platform.OS === 'web' ? undefined : AppState.addEventListener('change', state => {
      if (state !== 'active') finish();
    });
    const browserDocument = Platform.OS === 'web' && typeof document !== 'undefined'
      && typeof document.addEventListener === 'function' && typeof document.removeEventListener === 'function' ? document : undefined;
    const visibilityChanged = () => { if (browserDocument?.hidden) finish(); };
    browserDocument?.addEventListener('visibilitychange', visibilityChanged);
    return () => {
      subscription?.remove();
      browserDocument?.removeEventListener('visibilitychange', visibilityChanged);
      animating.current = false;
      cancelAnimation(progress);
    };
  }, [finish, progress]);

  useEffect(() => {
    if (reduced || !motionAvailable) finish();
  }, [finish, reduced, motionAvailable]);

  const backStyle = useAnimatedStyle(() => {
    const angle = progress.get();
    return { opacity: angle < 0.5 ? 1 : 0, transform: [{ perspective: 900 }, { rotateY: `${angle * 180}deg` }] };
  });
  const frontStyle = useAnimatedStyle(() => {
    const angle = progress.get();
    return { opacity: angle >= 0.5 ? 1 : 0, transform: [{ perspective: 900 }, { rotateY: `${(angle - 1) * 180}deg` }] };
  });
  const lightStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0.7, 0.86, 1], [0, 0.22, 0], 'clamp'),
  }));

  function reveal() {
    if (requested.current) {
      finish();
      return;
    }
    requested.current = true;
    onOpen();
    const foreground = Platform.OS === 'web'
      ? typeof document === 'undefined' || !document.hidden
      : AppState.currentState == null || AppState.currentState === 'active';
    if (!motionAvailable || reduced || !foreground) {
      progress.set(1);
      setSettled(true);
      return;
    }
    animating.current = true;
    progress.set(withTiming(1, {
      duration: flipDuration, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.Never,
    }, complete => {
      if (complete) scheduleOnRN(finish);
    }));
  }

  return (
    <View style={styles.content}>
      <View style={[roleCardFrame, { maxWidth }]}>
        {!settled && <Animated.View aria-hidden style={[styles.face, backStyle]}>
          <RoleCard face="back" maxWidth={maxWidth} />
        </Animated.View>}
        {opened && <Animated.View aria-hidden={!settled} importantForAccessibility={settled ? 'auto' : 'no-hide-descendants'}
          style={[styles.face, frontStyle]}>
          <RoleCard face="front" role={role} team={team} language={language} maxWidth={maxWidth} />
          {!settled && <Animated.View aria-hidden pointerEvents="none"
            style={[styles.light, { borderColor: teamColors[team], backgroundColor: teamColors[team] }, lightStyle]} />}
        </Animated.View>}
        {!settled && <Pressable aria-hidden tabIndex={-1} onPress={reveal} style={StyleSheet.absoluteFill} />}
      </View>
      {!settled && <InvestigationButton label={opened ? copy.revealImmediately : copy.revealRole} onPress={reveal} />}
      {settled && documentBody()}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: investigation.space.sm },
  face: { ...StyleSheet.absoluteFill, backfaceVisibility: 'hidden' },
  light: { ...StyleSheet.absoluteFill, borderWidth: 4, borderRadius: investigation.border.corner },
});
