import { useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AUDIO_PILOT_ENABLED } from '../audio/AudioProvider';
import { AppScreen } from '../components/ui/AppScreen';
import { AppButton } from '../components/ui/AppButton';
import { AudioPreferenceControls } from '../components/ui/AudioPreferenceControls';
import { Colors } from '../constants/colors';
import { useLanguage } from '../i18n/LanguageContext';

const languages = [{ id: 'sr', label: 'Srpski' }, { id: 'en', label: 'English' }] as const;

export default function SettingsScreen() {
  const { language, setLanguage, t } = useLanguage();
  const router = useRouter();

  return (
    <AppScreen title={t.settings.title}>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>{t.settings.general}</Text>
        <Text style={styles.label}>{t.settings.language}</Text>
        <View style={styles.languages}>
          {languages.map(({ id, label }) => (
            <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: language === id }}
              style={[styles.choice, language === id && styles.selected]} onPress={() => setLanguage(id)}>
              <Text style={[styles.label, language === id && styles.selectedText]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>{t.settings.audio}</Text>
        <AudioPreferenceControls />
      </View>
      {AUDIO_PILOT_ENABLED && (
        <AppButton title={t.settings.audioPilot} variant="text" onPress={() => router.push('/audio-pilot' as Href)} />
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  section: { backgroundColor: Colors.surface, borderRadius: 12, padding: 14, gap: 10 },
  heading: { color: Colors.gold, fontWeight: '700', fontSize: 17 },
  label: { color: Colors.text, fontSize: 15 },
  languages: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  choice: { backgroundColor: Colors.surfaceLight, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  selected: { backgroundColor: Colors.gold },
  selectedText: { color: Colors.background, fontWeight: '700' },
});
