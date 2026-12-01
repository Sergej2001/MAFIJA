import { useState } from 'react';
import { Slider } from '@expo/ui/community/slider';
import { StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../components/ui/AppButton';
import { Colors } from '../constants/colors';
import { useLanguage } from '../i18n/LanguageContext';
import type { CinemaMix } from './roomAudioApi';

export function CinemaMixControls({ mix, save }: { mix: CinemaMix; save: (value: CinemaMix) => void }) {
  const { language, t } = useLanguage();
  const [draft, setDraft] = useState<Partial<CinemaMix>>({});
  const values = { ...mix, ...draft };
  const labels = {
    master: language === 'sr' ? 'Ukupna jačina' : 'Master volume',
    music: t.settings.music, ambience: t.settings.ambience,
    effects: t.settings.effects, narrator: t.settings.narrator,
  };
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{language === 'sr' ? 'Javni miks sobe' : 'Room public mix'}</Text>
      {(Object.keys(labels) as (keyof CinemaMix)[]).map(key => (
        <View key={key}>
          <Text style={styles.label}>{labels[key]} · {values[key]}%</Text>
          <Slider accessibilityLabel={labels[key]} minimumValue={0} maximumValue={100} step={1}
            minimumTrackTintColor={Colors.gold} value={values[key]}
            onValueChange={value => setDraft(current => ({ ...current, [key]: Math.round(value) }))} />
        </View>
      ))}
      <AppButton variant="secondary" title={language === 'sr' ? 'Sačuvaj javni miks' : 'Save public mix'}
        disabled={!Object.keys(draft).length} onPress={() => { save(values); setDraft({}); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8, padding: 12 },
  label: { color: Colors.text, fontSize: 15 },
});
