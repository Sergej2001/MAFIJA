import { useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLanguage } from '../../i18n/LanguageContext';
import { customRoomTranslations } from '../../i18n/customRoomTranslations';
import { gameTranslations } from '../../i18n/gameTranslations';
import { getApiErrorMessage, getCustomApiErrorMessage } from '../../services/apiError';
import { rematchService } from '../../services/rematchService';
import { ApiError } from '../../services/roomApiError';
import { roomSettingsDraft, submitRoomSettings, validateRoomSettings } from '../../services/roomSettings';
import type { Room } from '../../types/room';
import { InvestigationButton } from '../investigation/controls';
import { InvestigationNotice } from '../investigation/dossiers';
import { CaseFolder } from '../investigation/surfaces';
import { RoomSettingsForm } from './RoomSettingsForm';

export function LobbySettingsEditor({ room, sessionToken, offline, onCancel, onSaved }: {
  room: Room;
  sessionToken: string;
  offline: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t, language } = useLanguage();
  const custom = customRoomTranslations[language];
  const [settings, setSettings] = useState(() => roomSettingsDraft(room.settings));
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const issue = validateRoomSettings(settings, room.players.length);
  const errorMessage = error instanceof ApiError && error.status === 403
    ? gameTranslations[language].hostOnly
    : getCustomApiErrorMessage(error, language) ?? getApiErrorMessage(error, t.network);

  useLayoutEffect(() => () => {
    pending.current?.abort();
  }, []);

  async function save() {
    if (pending.current || issue || offline) return;
    const controller = new AbortController();
    pending.current = controller;
    setSaving(true);
    setError(null);
    try {
      const accepted = await submitRoomSettings(controller.signal, () =>
        rematchService.updateSettings(room.code, sessionToken, settings, controller.signal)
      );
      if (accepted) onSaved();
    } catch (error) {
      if (!controller.signal.aborted) setError(error);
    } finally {
      if (!controller.signal.aborted) {
        pending.current = null;
        setSaving(false);
      }
    }
  }

  return (
    <View style={styles.editor}>
      <CaseFolder>
      <RoomSettingsForm
        settings={settings}
        currentPlayers={room.players.length}
        disabled={saving}
        onChange={value => {
          setError(null);
          setSettings(value);
        }}
      />
      </CaseFolder>
      {error != null && (
        <InvestigationNotice message={errorMessage} tone="error" />
      )}
      <InvestigationButton label={custom.save} loading={saving} onPress={save} disabled={saving || offline || Boolean(issue)} />
      <InvestigationButton label={t.lobby.cancel} variant="outline" onPress={onCancel} disabled={saving} />
    </View>
  );
}

const styles = StyleSheet.create({
  editor: { gap: 14 },
});
