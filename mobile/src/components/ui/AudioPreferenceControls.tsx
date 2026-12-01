import { Slider } from '@expo/ui/community/slider';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { useAudio } from '../../audio/AudioProvider';
import { AUDIO_CATEGORIES, defaults } from '../../audio/preferences';
import type { Category, Preferences } from '../../audio/preferences';
import { Colors } from '../../constants/colors';
import { useLanguage } from '../../i18n/LanguageContext';
import { AppButton } from './AppButton';
import { InvestigationButton } from '../investigation/controls';
import { InvestigationNotice } from '../investigation/dossiers';
import { PanelSwitch, Volume } from '../investigation/settings';
import { DocumentText } from '../investigation/surfaces';

export function AudioPreferenceControls({ appearance = 'classic' }: { appearance?: 'classic' | 'investigation' } = {}) {
  const { preferences, ready, storageError, update, loadPreferences } = useAudio();
  const { t, language } = useLanguage();
  const labels = {
    MUSIC: t.settings.music,
    AMBIENCE: t.settings.ambience,
    SOUND_EFFECTS: t.settings.effects,
    NARRATOR: t.settings.narrator,
  };

  function changeCategory(category: Category, change: Partial<Preferences[Category]>) {
    update(current => ({ ...current, [category]: { ...current[category], ...change } }));
  }

  function changeVibration(vibration: boolean) {
    update(current => ({ ...current, vibration }));
  }

  if (appearance === 'investigation') {
    return (
      <View style={styles.controls}>
        {AUDIO_CATEGORIES.map(category => {
          const { enabled, volume } = preferences[category];
          const label = labels[category];
          const volumeLabel = enabled ? t.settings.volume : t.settings.savedVolume;
          return <View key={category} style={styles.controls}>
            <PanelSwitch label={label} value={enabled} language={language} disabled={!ready}
              onChange={next => changeCategory(category, { enabled: next })} />
            {ready && <Volume label={enabled ? label : `${label} · ${volumeLabel}`}
              accessibilityLabel={`${label} · ${volumeLabel}`} value={Math.round(volume * 100)}
              change={next => changeCategory(category, { volume: next / 100 })} />}
          </View>;
        })}
        <PanelSwitch label={t.settings.vibration} value={preferences.vibration} language={language} disabled={!ready}
          onChange={changeVibration} />
        {storageError ? <InvestigationNotice tone="error" message={ready ? t.settings.audioWriteError : t.settings.audioReadError} />
          : !ready && <DocumentText>{t.settings.loadingAudio}</DocumentText>}
        {!ready && storageError && <InvestigationButton label={t.reconnection.retry} variant="paper" onPress={() => void loadPreferences()} />}
        <InvestigationButton label={t.settings.resetAudio} variant="paper" disabled={!ready} onPress={() => update(defaults)} />
      </View>
    );
  }

  return (
    <View style={styles.controls}>
      {AUDIO_CATEGORIES.map(category => {
        const { enabled, volume } = preferences[category];
        const label = labels[category];
        const volumeLabel = enabled ? t.settings.volume : t.settings.savedVolume;
        return (
          <View key={category} style={styles.category}>
            <View style={styles.row}>
              <Text style={styles.label}>{label} · {Math.round(volume * 100)}%{!enabled && ` · ${t.settings.savedVolume}`}</Text>
              <Switch accessibilityLabel={label} value={enabled} disabled={!ready}
                onValueChange={next => changeCategory(category, { enabled: next })} />
            </View>
            {ready && (
              <Slider accessibilityLabel={`${label} · ${volumeLabel}`} value={volume}
                minimumValue={0} maximumValue={1} step={0.01} minimumTrackTintColor={Colors.gold}
                onValueChange={next => changeCategory(category, { volume: next })} />
            )}
          </View>
        );
      })}
      <View style={styles.row}>
        <Text style={styles.label}>{t.settings.vibration}</Text>
        <Switch accessibilityLabel={t.settings.vibration} value={preferences.vibration} disabled={!ready}
          onValueChange={changeVibration} />
      </View>
      {storageError ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {ready ? t.settings.audioWriteError : t.settings.audioReadError}
        </Text>
      ) : !ready && <Text style={styles.label}>{t.settings.loadingAudio}</Text>}
      {!ready && storageError && (
        <AppButton title={t.reconnection.retry} variant="text" onPress={() => void loadPreferences()} />
      )}
      <AppButton title={t.settings.resetAudio} variant="text" disabled={!ready} onPress={() => update(defaults)} />
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { gap: 8 },
  category: { gap: 4, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: Colors.border },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  label: { color: Colors.text, flexShrink: 1, fontSize: 15 },
  error: { color: Colors.error, fontSize: 14 },
});
