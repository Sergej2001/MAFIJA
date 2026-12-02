import { useState } from 'react';
import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { dossierColumns, dossierState, timerDisplay } from './presentation';
import type { DossierSelection, DossierStatus, InvestigationLanguage } from './presentation';
import { InvestigationIcon } from './InvestigationIcon';
import { CaseDocument, displayFont } from './surfaces';
import { roleIllustration } from './roleIllustration';
import { investigation as theme } from './theme';
import type { Role } from '../../types/game';

const { color, border, space, size, text, shadow } = theme;

export type PlayerDossierProps = {
  name: string;
  status: DossierStatus;
  language: InvestigationLanguage;
  host?: boolean;
  selfLabel?: string;
  publicStatusLabel?: string;
  detail?: string;
  archiveTag?: { teamLabel: string; color: string };
  revealedRole?: { name: string; color: string };
  portraitRole?: Role;
  interactionDisabled?: boolean;
  selection?: DossierSelection;
  onPress?: () => void;
  variant?: 'regular' | 'small' | 'horizontal';
};

export function DossierPortrait({ role, compact = false, crossedOut, detailed = false }: {
  role?: Role; compact?: boolean; crossedOut?: boolean; detailed?: boolean;
}) {
  const source = role && roleIllustration(role, detailed ? 'portrait' : 'thumb');
  const [failedSource, setFailedSource] = useState<typeof source>();
  return (
    <View aria-hidden style={[styles.portrait, compact && styles.smallPortrait, detailed && Boolean(source) && styles.detailedPortrait]}>
      <View style={styles.head} />
      <View style={styles.shoulders} />
      {source && source !== failedSource && <Image key={role} aria-hidden source={source} resizeMode="cover"
        onError={() => setFailedSource(source)} style={styles.roleImage} />}
      {crossedOut && <View style={styles.cross} pointerEvents="none">
        <View style={[styles.strike, styles.strikeForward]} />
        <View style={[styles.strike, styles.strikeBack]} />
      </View>}
    </View>
  );
}

export function PlayerDossier({ name, status, language, host = false, selfLabel, publicStatusLabel, detail, archiveTag, revealedRole, portraitRole, interactionDisabled = false, selection, onPress, variant = 'regular' }: PlayerDossierProps) {
  const [focused, setFocus] = useState(false);
  const state = dossierState(status, host, selection, language);
  const horizontal = variant === 'horizontal' && !revealedRole;
  const publicLabel = archiveTag?.teamLabel ?? publicStatusLabel ?? state.publicLabel;
  const disabled = interactionDisabled || state.disabled;
  const copy = [name, revealedRole?.name, publicLabel, selfLabel, detail, state.selectionLabel].filter(Boolean).join(', ');
  const card = [
    styles.dossier, horizontal && styles.horizontal,
    revealedRole && styles.revealed,
    !revealedRole && (status === 'eliminated' || status === 'departed' || status === 'disconnected') && styles.muted,
    (state.selected || selfLabel) && styles.selected, disabled && !state.selected && styles.inactive,
  ];
  const contents = (
    <>
      {!horizontal && <View aria-hidden style={styles.pin} />}
      <DossierPortrait role={portraitRole} compact={variant !== 'regular'} crossedOut={state.crossedOut} />
      {revealedRole && status === 'departed' && <View aria-hidden style={styles.departureMark}>
        <InvestigationIcon name="departure" color={color.secondary} size={14} />
      </View>}
      <View style={styles.identity}>
        <Text style={[styles.name, !horizontal && styles.center, archiveTag && { color: archiveTag.color }]}>{name}</Text>
        {revealedRole
          ? <Text style={[styles.roleName, styles.center, { color: revealedRole.color }]}>{revealedRole.name}</Text>
          : !archiveTag && <Text style={[styles.status, !horizontal && styles.center, state.crossedOut && styles.eliminated]}>{publicLabel}</Text>}
        {detail && <Text style={[styles.status, !horizontal && styles.center]}>{detail}</Text>}
        {selfLabel && <Text style={[styles.selection, !horizontal && styles.center]}>{selfLabel}</Text>}
        {selection && selection !== 'available' && (
          <Text style={[styles.selection, !horizontal && styles.center]}>{state.selected ? '✓ ' : ''}{state.selectionLabel}</Text>
        )}
      </View>
    </>
  );
  if (!onPress) return <View accessible accessibilityLabel={copy} style={card}>{contents}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={copy}
      aria-selected={state.selected} aria-disabled={disabled} disabled={disabled}
      onPress={onPress} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
      style={({ pressed }) => [card, focused && styles.focused, pressed && styles.pressed]}>
      {contents}
    </Pressable>
  );
}

export function PlayerDossierGrid({ players, maximumColumns = 3 }: {
  players: (PlayerDossierProps & { id: string })[]; maximumColumns?: 2 | 3;
}) {
  const [width, setWidth] = useState(0);
  const { fontScale } = useWindowDimensions();
  const columns = dossierColumns(width, fontScale, maximumColumns);
  const itemWidth = Math.max(0, (width - (columns - 1) * space.sm) / columns);
  return (
    <View style={styles.grid} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {players.map(({ id, ...player }) => (
        <View key={id} style={{ width: width ? itemWidth : '100%' }}>
          <PlayerDossier {...player} variant={player.variant ?? (columns > 1 ? 'small' : 'regular')} />
        </View>
      ))}
    </View>
  );
}

export function PhaseTimer({ label, seconds, totalSeconds, compact = false, warning = false }: {
  label: string; seconds: number; totalSeconds?: number; compact?: boolean; warning?: boolean;
}) {
  const progress = typeof totalSeconds === 'number' && totalSeconds > 0 && Number.isFinite(seconds)
    ? Math.max(0, Math.min(100, seconds / totalSeconds * 100)) : undefined;
  return (
    <CaseDocument title={label}>
      <Text style={[styles.timer, compact && styles.timerCompact, warning && styles.timerWarning]}>{timerDisplay(seconds)}</Text>
      {progress !== undefined && <View accessibilityRole="progressbar" accessibilityLabel={label}
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} style={styles.track}>
        <View style={[styles.fill, { width: `${progress}%` }]} />
      </View>}
    </CaseDocument>
  );
}

export function InvestigationNotice({ message, tone = 'info' }: {
  message: string; tone?: 'info' | 'success' | 'warning' | 'error';
}) {
  const ink = { info: color.ink, success: color.active, warning: color.warning, error: color.destructive }[tone];
  return <Text accessibilityRole={tone === 'error' ? 'alert' : 'text'} style={[styles.notice, { color: ink, borderColor: ink }]}>{message}</Text>;
}

export function RoleDossier({ title, description, team, role, stamp, children }: {
  title: string; description: string; team: keyof typeof theme.team; role?: Role; stamp?: ReactNode; children?: ReactNode;
}) {
  return (
    <CaseDocument title={title} stamp={stamp}>
      <View style={[styles.rolePortrait, { borderColor: theme.team[team] }]}><DossierPortrait role={role} detailed /></View>
      <Text style={styles.description}>{description}</Text>
      {children}
    </CaseDocument>
  );
}

const styles = StyleSheet.create({
  dossier: {
    minWidth: 0, minHeight: size.touch, gap: space.xs, alignItems: 'center',
    padding: space.sm, borderWidth: border.strong, borderRadius: border.corner, borderColor: color.folder,
    backgroundColor: color.paper, ...shadow,
  },
  revealed: { paddingBottom: space.xs },
  departureMark: {
    position: 'absolute', top: space.sm, left: space.xs, padding: space.xxs,
    borderWidth: border.line, borderColor: color.edge, backgroundColor: color.paperLight,
  },
  horizontal: { flexDirection: 'row', gap: space.md },
  identity: { alignSelf: 'stretch', flexShrink: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  muted: { backgroundColor: color.muted },
  selected: { backgroundColor: color.selected, borderColor: color.accent },
  inactive: { backgroundColor: color.disabledPaper },
  focused: { borderColor: color.focus },
  pressed: { backgroundColor: color.pressed },
  pin: { position: 'absolute', top: 2, right: 5, width: 7, height: 7, borderRadius: 5, backgroundColor: color.red },
  portrait: {
    width: size.portrait, height: size.portrait, position: 'relative', overflow: 'hidden',
    backgroundColor: color.portrait, borderColor: color.light, borderWidth: space.xxs, alignSelf: 'center',
  },
  smallPortrait: { width: size.portraitSmall, height: size.portraitSmall },
  detailedPortrait: { width: 108, height: 144 },
  roleImage: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  head: { position: 'absolute', top: '22%', left: '33%', width: '34%', height: '34%', borderRadius: 40, backgroundColor: color.silhouette },
  shoulders: { position: 'absolute', top: '54%', left: '11%', width: '78%', height: '70%', borderRadius: 48, backgroundColor: color.silhouette },
  cross: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  strike: { width: '137%', height: 4, position: 'absolute', backgroundColor: color.destructive },
  strikeForward: { transform: [{ rotate: '45deg' }] },
  strikeBack: { transform: [{ rotate: '-45deg' }] },
  name: { fontSize: text.small, fontWeight: '800', color: color.ink },
  status: { fontSize: text.status, fontWeight: '700', color: color.active },
  eliminated: { color: color.destructive },
  roleName: { fontWeight: '700', fontSize: text.small },
  selection: { color: color.accent, fontWeight: '800', fontSize: text.status, marginTop: space.xxs },
  grid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  timer: { color: color.accent, fontSize: text.timer, fontFamily: displayFont, fontVariant: ['tabular-nums'], fontWeight: '700' },
  timerCompact: { fontSize: text.title },
  timerWarning: { color: color.destructive },
  track: { height: 5, backgroundColor: color.folder },
  fill: { height: '100%', backgroundColor: color.accent },
  notice: { padding: space.md, borderLeftWidth: 3, backgroundColor: color.light, fontSize: text.body },
  rolePortrait: { alignSelf: 'flex-start', borderWidth: border.strong, padding: space.xxs },
  description: { color: color.ink, fontSize: text.body, lineHeight: 23 },
});
