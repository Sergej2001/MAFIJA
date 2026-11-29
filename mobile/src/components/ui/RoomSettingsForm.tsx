import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../constants/colors';
import { useLanguage } from '../../i18n/LanguageContext';
import { customRoomTranslations, modeLabelKeys } from '../../i18n/customRoomTranslations';
import {
  changeRoomCapacity, defaultCustomRules, discussionTimes, editRoomSettings, gameModes, validateRoomSettings,
} from '../../services/roomSettings';
import type { RoomSettings } from '../../types/room';
import { CustomRulesForm } from './CustomRulesForm';
import { SettingCounter, SettingOptions } from './SettingControls';

export function RoomSettingsForm({ settings, currentPlayers = 0, disabled, onChange }: {
  settings: RoomSettings;
  currentPlayers?: number;
  disabled: boolean;
  onChange: (settings: RoomSettings) => void;
}) {
  const { t, language } = useLanguage();
  const custom = customRoomTranslations[language];
  const issue = validateRoomSettings(settings, currentPlayers);
  const minPlayers = Math.max(4, currentPlayers);
  return (
    <>
      <View style={styles.section}>
        <Text style={styles.label}>{t.createRoom.maxPlayers}</Text>
        <SettingCounter
          label={t.createRoom.maxPlayers}
          value={settings.maxPlayers}
          min={minPlayers}
          max={20}
          disabled={disabled}
          onChange={capacity => onChange(changeRoomCapacity(settings, Math.max(minPlayers, capacity)))}
        />
      </View>
      <View style={styles.section}>
        <Text style={styles.label}>{t.createRoom.discussionTime}</Text>
        <SettingOptions
          values={discussionTimes}
          selected={settings.discussionTime}
          label={time => `${time}s`}
          onSelect={discussionTime => onChange(editRoomSettings({ ...settings, discussionTime }))}
          disabled={disabled}
        />
      </View>
      <View style={styles.section}>
        <Text style={styles.label}>{t.createRoom.gameMode}</Text>
        <SettingOptions
          values={gameModes}
          selected={settings.gameMode}
          label={mode => t.createRoom[modeLabelKeys[mode]]}
          onSelect={gameMode => onChange(editRoomSettings({ ...settings, gameMode }))}
          disabled={disabled}
        />
      </View>
      {settings.gameMode === 'CUSTOM' && (
        <CustomRulesForm
          rules={settings.customRules ?? defaultCustomRules()}
          capacity={settings.maxPlayers}
          disabled={disabled}
          onChange={customRules => onChange(editRoomSettings({ ...settings, customRules }))}
        />
      )}
      {issue && <Text accessibilityLiveRegion="polite" style={styles.error}>{custom.errors[issue]}</Text>}
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  label: { color: Colors.textSecondary, fontSize: 15, fontWeight: '600' },
  error: { color: Colors.error, fontSize: 14 },
});
