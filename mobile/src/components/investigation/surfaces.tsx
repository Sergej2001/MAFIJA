import type { ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { InvestigationButton } from './controls';
import { InvestigationIcon } from './InvestigationIcon';
import { investigation as theme } from './theme';

const { color, space, text, size, border, shadow } = theme;
export const displayFont = Platform.select({ ios: 'Courier New', android: 'monospace', web: 'Courier New, Courier, monospace', default: 'monospace' });

export function Grain({ paper = false }: { paper?: boolean }) {
  return (
    <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
      {[6, 19, 34, 58, 77, 94].map(top => (
        <View key={top} style={[styles.grain, { top: `${top}%`, backgroundColor: paper ? color.paperGrain : color.grain }]} />
      ))}
    </View>
  );
}

export function InvestigationScreen({ children, footer, overlay, mode = 'normal', scroll = true }: {
  children: ReactNode; footer?: ReactNode; overlay?: ReactNode; mode?: 'normal' | keyof typeof theme.phase; scroll?: boolean;
}) {
  return (
    <SafeAreaView style={[styles.screen, mode !== 'normal' && { backgroundColor: theme.phase[mode] }]}>
      <Grain />
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.scroll, mode === 'reveal' && styles.revealScroll]} keyboardShouldPersistTaps="handled">
          <View style={[styles.content, mode === 'reveal' && styles.revealContent]}>{children}</View>
        </ScrollView>
      ) : <View style={styles.fixedContent}>{children}</View>}
      {footer && <View style={styles.footer}>{footer}</View>}
      {overlay}
    </SafeAreaView>
  );
}

export function InvestigationHeader({ title, subtitle, back, leading, action }: {
  title: ReactNode; subtitle?: string; back?: { label: string; onPress: () => void }; leading?: ReactNode; action?: ReactNode;
}) {
  const centered = typeof title !== 'string';
  const backButton = back && <InvestigationButton variant="outline" label={back.label}
    icon="←" iconOnly={centered} onPress={back.onPress} />;
  return (
    <View style={styles.section}>
      {!centered && backButton}
      <View style={[styles.titleRow, centered && styles.centeredTitleRow]}>
        {centered && <View style={styles.headingSide}>{leading ?? backButton}</View>}
        {centered ? title : <Text accessibilityRole="header" style={styles.heading}>{title}</Text>}
        {centered ? <View style={[styles.headingSide, styles.trailing]}>{action}</View> : action}
      </View>
      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

export function InvestigationHeaderActions({ audio, settings, cinema, vertical = false }: {
  audio: { label: string; onPress: () => void };
  settings: { label: string; onPress: () => void };
  cinema?: { label: string; onPress: () => void };
  vertical?: boolean;
}) {
  return (
    <View style={[styles.actions, vertical && styles.verticalActions]}>
      <InvestigationButton {...audio} variant="outline" icon={<InvestigationIcon name="volume" color={color.light} />} iconOnly />
      <InvestigationButton {...settings} variant="outline" icon={<InvestigationIcon name="settings" color={color.light} />} iconOnly />
      {cinema && <InvestigationButton {...cinema} variant="outline" icon={<InvestigationIcon name="tv" color={color.light} />} iconOnly />}
    </View>
  );
}

export function EvidenceStamp({ label, tone = 'red' }: { label: string; tone?: 'red' | 'green' | 'ink' }) {
  const ink = tone === 'red' ? color.accent : tone === 'green' ? color.active : color.ink;
  return <Text style={[styles.stamp, { color: ink, borderColor: ink }]}>{label}</Text>;
}

export function CaseDocument({ title, stamp, compact, children }: { title?: string; stamp?: ReactNode; compact?: boolean; children: ReactNode }) {
  return (
    <View style={[styles.document, compact && styles.compactDocument]}>
      <Grain paper />
      {title && <Text accessibilityRole="header" style={styles.documentTitle}>{title}</Text>}
      {children}
      {stamp}
    </View>
  );
}

export function CaseFolder({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <View style={styles.folder}>
      {label && <Text style={styles.folderTab}>{label}</Text>}
      {children}
    </View>
  );
}

export function DocumentText({ children }: { children: ReactNode }) {
  return <Text style={styles.body}>{children}</Text>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.board },
  grain: { height: StyleSheet.hairlineWidth, position: 'absolute', left: 0, right: 0 },
  scroll: { flexGrow: 1, padding: space.lg },
  content: { width: '100%', maxWidth: size.content, alignSelf: 'center', gap: space.lg },
  revealScroll: { paddingVertical: space.sm },
  revealContent: { gap: space.sm },
  fixedContent: { flex: 1, width: '100%', maxWidth: size.content, alignSelf: 'center', gap: space.lg, padding: space.lg },
  footer: { width: '100%', maxWidth: size.content, alignSelf: 'center', paddingHorizontal: space.lg, paddingTop: space.sm },
  section: { gap: space.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.sm },
  verticalActions: { flexDirection: 'column', gap: space.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  centeredTitleRow: { alignItems: 'flex-start' },
  headingSide: { flex: 1, alignItems: 'flex-start', paddingTop: space.sm },
  trailing: { alignItems: 'flex-end' },
  heading: { flex: 1, color: color.light, fontFamily: displayFont, fontSize: text.title, fontWeight: '700' },
  subtitle: { color: color.paper, fontSize: text.body },
  body: { color: color.ink, fontSize: text.body, lineHeight: 23 },
  stamp: {
    alignSelf: 'flex-start', borderWidth: border.strong, paddingHorizontal: space.sm, paddingVertical: space.xs,
    fontSize: text.small, fontFamily: displayFont, fontWeight: '700', textTransform: 'uppercase',
  },
  document: {
    gap: space.md, padding: space.lg, borderWidth: border.line, borderColor: color.edge,
    borderRadius: border.corner, backgroundColor: color.paper, ...shadow,
  },
  documentTitle: { color: color.ink, fontFamily: displayFont, fontSize: text.subtitle, fontWeight: '700' },
  compactDocument: { gap: space.xs, padding: space.md },
  folder: {
    gap: space.sm, padding: space.md, borderWidth: border.strong, borderColor: color.edge,
    borderRadius: border.corner, backgroundColor: color.folder, ...shadow,
  },
  folderTab: {
    alignSelf: 'flex-start', padding: space.xs, borderBottomWidth: border.line, borderColor: color.edge,
    color: color.ink, fontFamily: displayFont, fontSize: text.small, fontWeight: '700',
  },
});
