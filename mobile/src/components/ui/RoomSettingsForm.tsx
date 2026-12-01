import { StyleSheet, Text } from 'react-native';
import { investigation } from '../investigation/theme';
import { useLanguage } from '../../i18n/LanguageContext';
import { customRoomTranslations, modeLabelKeys } from '../../i18n/customRoomTranslations';
import {
  changeRoomCapacity, discussionTimes, editRoomSettings, gameModes, validateRoomSettings,
} from '../../services/roomSettings';
import type { RoomSettings } from '../../types/room';
import { CustomSettingsSections } from './CustomSettingsSections';
import { CaseDocument } from '../investigation/surfaces';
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
      <CaseDocument title={t.createRoom.maxPlayers}>
        <SettingCounter
          label={t.createRoom.maxPlayers}
          value={settings.maxPlayers}
          min={minPlayers}
          max={20}
          disabled={disabled}
          onChange={capacity => onChange(changeRoomCapacity(settings, Math.max(minPlayers, capacity)))}
        />
      </CaseDocument>
      {settings.gameMode !== 'CUSTOM' && <CaseDocument title={t.createRoom.discussionTime}>
        <SettingOptions
          values={discussionTimes}
          selected={settings.discussionTime}
          label={time => `${time}s`}
          onSelect={discussionTime => onChange(editRoomSettings({ ...settings, discussionTime }))}
          disabled={disabled}
        />
      </CaseDocument>}
      <CaseDocument title={t.createRoom.gameMode}>
        <SettingOptions
          values={gameModes}
          selected={settings.gameMode}
          label={mode => t.createRoom[modeLabelKeys[mode]]}
          onSelect={gameMode => onChange(editRoomSettings({ ...settings, gameMode }))}
          disabled={disabled}
        />
      </CaseDocument>
      {settings.gameMode === 'CUSTOM' && (
        <CustomSettingsSections settings={settings} disabled={disabled} onChange={onChange} />
      )}
      {issue && <Text accessibilityLiveRegion="polite" style={styles.error}>{custom.errors[issue]}</Text>}
    </>
  );
}

const styles = StyleSheet.create({
  error: { color: investigation.color.destructive, fontSize: 14 },
});
