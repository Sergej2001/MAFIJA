import { useState } from 'react';
import { Slider } from '@expo/ui/community/slider';
import { StyleSheet, Text, View } from 'react-native';

import { InvestigationButton, InvestigationSwitch } from './controls';
import type { InvestigationLanguage } from './presentation';
import { investigation } from './theme';

const settingsCopy = {
  sr: { current: 'Trenutno izabran', names: { sr: 'Srpski', en: 'Engleski' }, on: 'Uključeno', off: 'Isključeno' },
  en: { current: 'Currently selected', names: { sr: 'Serbian', en: 'English' }, on: 'On', off: 'Off' },
};

export function InvestigationLanguageChoices({ language, locale, change }: {
  language: InvestigationLanguage; locale: InvestigationLanguage; change?: (language: InvestigationLanguage) => void;
}) {
  const t = settingsCopy[locale];
  return (
    <View style={styles.language}>
      <Text aria-live="polite" style={styles.currentLanguage}>{t.current}: {t.names[language]}</Text>
      {change && <View style={styles.row}>
        {(['sr', 'en'] as const).map(option => (
          <InvestigationButton key={option} label={t.names[option]} icon={option === language ? '✓' : undefined}
            variant={option === language ? 'primary' : 'paper'} selected={option === language} onPress={() => change(option)} />
        ))}
      </View>}
    </View>
  );
}

export function PanelSwitch({ label, value, onChange, language, disabled }: {
  label: string; value: boolean; onChange: (value: boolean) => void; language: InvestigationLanguage; disabled?: boolean;
}) {
  return <InvestigationSwitch label={label} value={value} onChange={onChange} disabled={disabled} statusLabel={value ? settingsCopy[language].on : settingsCopy[language].off} />;
}

export function Volume({ label, accessibilityLabel = label, value, change }: { label: string; accessibilityLabel?: string; value: number; change: (value: number) => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <View>
      <View style={styles.volumeLabel}>
        <Text style={styles.volumeName}>{label}</Text>
        <Text style={styles.percentage}>{value}%</Text>
      </View>
      <View style={[styles.volumeControl, focused && styles.volumeFocus]}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
        {/* The platform slider keeps its input and accessibility behavior while the track stays themed. */}
        <View aria-hidden pointerEvents="none" style={styles.trackFrame}>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${value}%` }]} />
            <View style={[styles.thumb, { left: `${value}%` }]} />
          </View>
        </View>
        <Slider accessibilityLabel={accessibilityLabel} value={value} minimumValue={0} maximumValue={100}
          step={1} minimumTrackTintColor={investigation.color.accent} maximumTrackTintColor={investigation.color.muted}
          thumbTintColor={investigation.color.accent} style={styles.slider} onValueChange={change} />
      </View>
    </View>
  );
}

const { color, size, space, text } = investigation;
const styles = StyleSheet.create({
  language: { gap: space.sm },
  currentLanguage: { color: color.ink, fontSize: text.body, fontWeight: '700' },
  volumeLabel: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  volumeName: { flexShrink: 1, fontSize: text.body, color: color.ink },
  percentage: { fontSize: text.body, fontWeight: '800', color: color.accent, fontVariant: ['tabular-nums'] },
  volumeControl: { height: size.touch, borderWidth: investigation.border.line, borderColor: 'transparent' },
  volumeFocus: { borderColor: color.focus },
  trackFrame: { ...StyleSheet.absoluteFill, justifyContent: 'center', paddingHorizontal: space.md },
  track: { height: 5, backgroundColor: color.muted, borderRadius: 3 },
  fill: { height: '100%', backgroundColor: color.accent, borderRadius: 3 },
  thumb: { position: 'absolute', top: -6, marginLeft: -8, width: 16, height: 16, borderRadius: 8, backgroundColor: color.accent },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: investigation.space.sm },
  slider: { height: size.touch, width: '100%', margin: 0, opacity: 0.01 },
});
