import { StyleSheet, Text, View } from 'react-native';
import { investigation } from '../investigation/theme';
import { useLanguage } from '../../i18n/LanguageContext';
import { customPhaseTranslations } from '../../i18n/customPhaseTranslations';
import { actionTimes, customDiscussionTimes, defaultPhaseOptions, phaseFlags } from '../../services/roomSettings';
import type { CustomPhaseOptions } from '../../types/room';
import { InvestigationButton } from '../investigation/controls';
import { PanelSwitch } from '../investigation/settings';
import { SettingOptions } from './SettingControls';

type Props = {
  options: CustomPhaseOptions;
  discussionTime: number;
  disabled?: boolean;
  onChange?: (options: CustomPhaseOptions, discussionTime: number) => void;
};

export function CustomPhaseForm({ options, discussionTime, disabled = false, onChange }: Props) {
  const { language, t } = useLanguage();
  const labels = customPhaseTranslations[language];
  const timers = [
    { key: 'nightSeconds', label: labels.night, value: options.nightSeconds, times: actionTimes },
    { key: 'discussionTime', label: t.createRoom.discussionTime, value: discussionTime, times: customDiscussionTimes },
    { key: 'votingSeconds', label: labels.voting, value: options.votingSeconds, times: actionTimes },
  ] as const;

  return (
    <View style={styles.form}>
      <Text style={styles.title}>{labels.timers}</Text>
      {timers.map(({ key, label, value, times }) => (
        <View key={key} style={styles.field}>
          <Text style={styles.text}>{label}{!onChange && ` · ${value} ${t.createRoom.seconds}`}</Text>
          {onChange && (
            <SettingOptions
              context={label} values={times} selected={value} label={seconds => `${seconds}s`} disabled={disabled}
              onSelect={seconds => key === 'discussionTime'
                ? onChange(options, seconds)
                : onChange({ ...options, [key]: seconds }, discussionTime)}
            />
          )}
        </View>
      ))}
      <Text style={styles.title}>{labels.rules}</Text>
      {phaseFlags.map(flag => (
        <View key={flag} style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text style={styles.text}>{labels.flags[flag]}</Text>
            {onChange && <Text style={styles.hint}>{labels.descriptions[flag]}</Text>}
          </View>
          {onChange ? (
            <PanelSwitch
              language={language}
              label={labels.flags[flag]}
              value={options[flag]}
              disabled={disabled}
              onChange={value => onChange({ ...options, [flag]: value }, discussionTime)}
            />
          ) : <Text style={styles.hint}>{options[flag] ? labels.on : labels.off}</Text>}
        </View>
      ))}
      {onChange && (
        <InvestigationButton label={labels.defaults} variant="paper" disabled={disabled}
          onPress={() => onChange(defaultPhaseOptions, 120)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 10 },
  field: { gap: 6 },
  title: { color: investigation.color.accent, fontWeight: '700', fontSize: 16 },
  text: { color: investigation.color.ink, fontSize: 15 },
  hint: { color: investigation.color.secondary, fontSize: 13 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  switchText: { flex: 1, gap: 3 },
});
