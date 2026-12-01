import { useState } from 'react';
import { Slider } from '@expo/ui/community/slider';
import { StyleSheet, Text, View } from 'react-native';
import { InvestigationButton } from '../components/investigation/controls';
import { Volume } from '../components/investigation/settings';
import { CaseDocument, DocumentText } from '../components/investigation/surfaces';
import { investigationLobby } from '../i18n/investigationLobby';
import { AppButton } from '../components/ui/AppButton';
import { Colors } from '../constants/colors';
import { useLanguage } from '../i18n/LanguageContext';
import type { CinemaMix } from './roomAudioApi';

export function CinemaMixControls({ mix, save, themed = false }: { mix: CinemaMix; save: (value: CinemaMix) => void; themed?: boolean }) {
  const { language, t } = useLanguage();
  const [draft, setDraft] = useState<Partial<CinemaMix>>({});
  const values = { ...mix, ...draft };
  const labels = {
    master: language === 'sr' ? 'Ukupna jačina' : 'Master volume',
    music: t.settings.music, ambience: t.settings.ambience,
    effects: t.settings.effects, narrator: t.settings.narrator,
  };
  if (themed) return (
    <CaseDocument title={language === 'sr' ? 'Javni miks sobe' : 'Room public mix'}>
      {(Object.keys(labels) as (keyof CinemaMix)[]).map(key => (
        <Volume key={key} label={labels[key]} value={values[key]}
          change={value => setDraft(current => ({ ...current, [key]: Math.round(value) }))} />
      ))}
      <DocumentText>{investigationLobby[language].publicMute}</DocumentText>
      <InvestigationButton variant="paper" label={language === 'sr' ? 'Sačuvaj javni miks' : 'Save public mix'}
        disabled={!Object.keys(draft).length} onPress={() => { save(values); setDraft({}); }} />
    </CaseDocument>
  );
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
