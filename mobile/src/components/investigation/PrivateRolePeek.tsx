import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { AccessibilityInfo, AppState, Image, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FlipInYRight, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { gameTranslations } from '../../i18n/gameTranslations';
import { helpCopy } from '../../i18n/helpTranslations';
import type { Role, Team } from '../../types/game';
import { RoleCard } from './RoleCard';
import { roleIllustration } from './roleIllustration';
import { displayFont, Grain } from './surfaces';
import { investigation } from './theme';

const turn = FlipInYRight.duration(240).reduceMotion(ReduceMotion.System);
const holdDelay = 200;
const backWidth = 38;

export function usePrivateRolePeek(scope: string | null) {
  const context = useMemo(() => scope ? Symbol() : null, [scope]);
  const [openedContext, setOpenedContext] = useState<symbol | null>(null);
  const focused = useRef(false);
  const heldContext = useRef<symbol | null>(null);

  const close = useCallback(() => {
    heldContext.current = null;
    setOpenedContext(null);
  }, []);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => {
      focused.current = false;
      close();
    };
  }, [close]));

  useEffect(() => {
    if (Platform.OS !== 'web') {
      const state = AppState.addEventListener('change', next => { if (next !== 'active') close(); });
      const blur = Platform.OS === 'android' ? AppState.addEventListener('blur', close) : undefined;
      return () => {
        state.remove();
        blur?.remove();
      };
    }

    const browserWindow = typeof window !== 'undefined'
      && typeof window.addEventListener === 'function' && typeof window.removeEventListener === 'function' ? window : undefined;
    const browserDocument = typeof document !== 'undefined'
      && typeof document.addEventListener === 'function' && typeof document.removeEventListener === 'function' ? document : undefined;
    const events = ['blur', 'pagehide', 'offline'] as const;
    events.forEach(event => browserWindow?.addEventListener(event, close));
    browserDocument?.addEventListener('visibilitychange', close);
    return () => {
      events.forEach(event => browserWindow?.removeEventListener(event, close));
      browserDocument?.removeEventListener('visibilitychange', close);
    };
  }, [close]);

  function mayOpen() {
    const foreground = Platform.OS === 'web'
      ? typeof document === 'undefined' || !document.hidden
      : AppState.currentState == null || AppState.currentState === 'active';
    return focused.current && foreground;
  }

  return {
    visible: context !== null && openedContext === context,
    begin: () => { heldContext.current = mayOpen() ? context : null; },
    reveal: () => { if (context && heldContext.current === context && mayOpen()) setOpenedContext(context); },
    close,
    readRole: (label: string) => { if (scope && mayOpen()) AccessibilityInfo.announceForAccessibility(label); },
  };
}

export function PrivateRolePeekTrigger({ language, spokenRole, peek }: {
  language: 'sr' | 'en'; spokenRole: string; peek: ReturnType<typeof usePrivateRolePeek>;
}) {
  const copy = gameTranslations[language];

  return (
    <Pressable style={styles.trigger} accessibilityRole="button"
      accessibilityLabel={copy.rolePeek} accessibilityHint={copy.rolePeekHint}
      accessibilityActions={[{ name: 'activate', label: copy.rolePeekRead }]}
      onAccessibilityAction={event => {
        if (event.nativeEvent.actionName === 'activate') peek.readRole(spokenRole);
      }}
      delayLongPress={holdDelay} pressRetentionOffset={0}
      onPressIn={peek.begin} onLongPress={peek.reveal} onPressOut={peek.close}
      onTouchCancel={peek.close} onBlur={peek.close}>
      <View pointerEvents="none" style={styles.triggerArtwork}>
        <RoleCard face="back" maxWidth={backWidth} />
      </View>
    </Pressable>
  );
}

export function PrivateRolePeekPreview({ role, team, language, victory, details }: {
  role: Role; team: Team; language: 'sr' | 'en'; victory: string; details: readonly string[];
}) {
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const compact = height - insets.top - insets.bottom < 610 || width < 360;
  const copy = gameTranslations[language];
  const labels = helpCopy[language];
  const illustration = roleIllustration(role, 'thumb');
  const ink = teamInk[team];

  return (
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.overlay, {
      top: insets.top + size.gameHeader + space.lg + space.xs,
      bottom: insets.bottom + space.md,
      paddingLeft: insets.left + space.lg,
      paddingRight: insets.right + space.lg,
    }]}>
      <Animated.View entering={turn} style={[styles.preview, { borderTopColor: ink }, compact && styles.compact]}>
        <Grain paper />
        <View style={styles.heading}>
          <View style={[styles.portrait, compact && styles.compactPortrait]}>
            {illustration && <Image source={illustration} resizeMode="cover" style={styles.image} />}
          </View>
          <View style={styles.identity}>
            <Text style={styles.stamp}>{language === 'sr' ? 'POVERLJIVO' : 'CONFIDENTIAL'}</Text>
            <Text style={[styles.name, { color: ink }]}>{copy.roles[role].name}</Text>
            <Text style={[styles.team, { color: ink }]}>{copy.teams[team]}</Text>
          </View>
        </View>
        <View style={styles.body}>
          <Text style={styles.label}>{labels.ability}</Text>
          <Text style={styles.copy}>{copy.roles[role].description}</Text>
        </View>
        <View style={styles.body}>
          <Text style={styles.label}>{labels.victory}</Text>
          <Text style={styles.copy}>{victory}</Text>
        </View>
        {details.length > 0 && <View style={styles.details}>
          {details.map(detail => <Text key={detail} style={styles.detail}>{detail}</Text>)}
        </View>}
      </Animated.View>
    </View>
  );
}

const { color, space, size, border, team } = investigation;
const teamInk = { MAFIA: team.mafia, TOWN: team.town, NEUTRAL: team.neutral };
const styles = StyleSheet.create({
  trigger: { width: size.touch, height: 54, alignItems: 'center', justifyContent: 'center' },
  triggerArtwork: { width: backWidth, height: 52, overflow: 'hidden', justifyContent: 'center' },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', zIndex: 5 },
  preview: {
    width: '100%', maxWidth: 420, gap: space.sm, padding: space.md, backgroundColor: color.paper,
    borderColor: color.edge, borderWidth: border.line, borderTopWidth: 3, borderRadius: border.corner,
    ...investigation.shadow,
  },
  compact: { padding: space.sm, gap: space.xs },
  heading: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  portrait: { width: 104, aspectRatio: 1.25, overflow: 'hidden', backgroundColor: color.board,
    borderWidth: border.line, borderColor: color.edge },
  compactPortrait: { width: 76 },
  image: { width: '100%', height: '100%' },
  identity: { flex: 1, gap: space.xxs },
  stamp: { color: color.accent, fontFamily: displayFont, fontWeight: '700', fontSize: 11 },
  name: { fontFamily: displayFont, fontSize: 21, fontWeight: '700' },
  team: { fontSize: 13, fontWeight: '700' },
  body: { gap: space.xxs, borderTopWidth: border.line, borderTopColor: color.edge, paddingTop: space.xs },
  label: { color: color.ink, fontSize: 14, fontWeight: '700' },
  copy: { color: color.ink, fontSize: 15, lineHeight: 20 },
  details: { gap: space.xxs, borderTopWidth: border.line, borderTopColor: color.edge, paddingTop: space.xs },
  detail: { color: color.secondary, fontSize: 13, lineHeight: 17 },
});
