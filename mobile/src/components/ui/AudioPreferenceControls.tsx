import { Slider } from '@expo/ui/community/slider';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { useAudio } from '../../audio/AudioProvider';
import { AUDIO_CATEGORIES, defaults } from '../../audio/preferences';
import { Colors } from '../../constants/colors';
import { useLanguage } from '../../i18n/LanguageContext';
import { AppButton } from './AppButton';

export function AudioPreferenceControls() {
  const { preferences, ready, storageError, update, loadPreferences } = useAudio();
  const { t } = useLanguage();
  const labels = {
    MUSIC: t.settings.music,
    AMBIENCE: t.settings.ambience,
    SOUND_EFFECTS: t.settings.effects,
    NARRATOR: t.settings.narrator,
  };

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
                onValueChange={next => update(current => ({
                  ...current, [category]: { ...current[category], enabled: next },
                }))} />
            </View>
            {ready && (
              <Slider accessibilityLabel={`${label} · ${volumeLabel}`} value={volume}
                minimumValue={0} maximumValue={1} step={0.01} minimumTrackTintColor={Colors.gold}
                onValueChange={next => update(current => ({
                  ...current, [category]: { ...current[category], volume: next },
                }))} />
            )}
          </View>
        );
      })}
      <View style={styles.row}>
        <Text style={styles.label}>{t.settings.vibration}</Text>
        <Switch accessibilityLabel={t.settings.vibration} value={preferences.vibration} disabled={!ready}
          onValueChange={vibration => update(current => ({ ...current, vibration }))} />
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
