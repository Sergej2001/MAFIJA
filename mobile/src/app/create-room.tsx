import { useAudio } from '../audio/AudioProvider';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';

import { AppScreen } from '../components/ui/AppScreen';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';
import { RoomSettingsForm } from '../components/ui/RoomSettingsForm';
import { useLanguage } from '../i18n/LanguageContext';
import { useRoom } from '../stores/RoomContext';
import { roomService } from '../services/roomService';
import { getApiErrorMessage, getCustomApiErrorMessage } from '../services/apiError';
import { roomSettingsDraft, validateRoomSettings } from '../services/roomSettings';

export default function CreateRoomScreen() {
  const { feedback, markRoomEntry } = useAudio();
  const { t, language } = useLanguage();
  const router = useRouter();
  const { beginSession } = useRoom();

  const [nickname, setNickname] = useState('');
  const [settings, setSettings] = useState(() => roomSettingsDraft({
    gameMode: 'EXTENDED', maxPlayers: 8, discussionTime: 120,
  }));
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const issue = validateRoomSettings(settings, 0);

  async function handleCreateRoom() {
    if (submitting.current || issue) return;
    const name = nickname.trim();

    if (name.length < 2 || name.length > 20) {
      feedback('invalid');
      setError(t.createRoom.invalidName);
      return;
    }

    submitting.current = true;
    setError('');
    setLoading(true);

    try {
      const session = await roomService.createRoom({ nickname: name, ...settings });
      markRoomEntry('roomCreated');
      await beginSession(session);
      router.replace('/lobby');
    } catch (error) {
      feedback('invalid');
      Alert.alert(t.network.error, getCustomApiErrorMessage(error, language) ?? getApiErrorMessage(error, t.network));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <AppScreen title={t.createRoom.title} subtitle={t.createRoom.subtitle}>
      <AppInput
        label={t.common.nickname}
        placeholder={t.common.nicknamePlaceholder}
        value={nickname}
        maxLength={20}
        editable={!loading}
        error={error}
        onChangeText={value => {
          setNickname(value);
          setError('');
        }}
      />
      <RoomSettingsForm settings={settings} disabled={loading} onChange={setSettings} />
      <AppButton
        title={loading ? t.network.loading : t.createRoom.create}
        onPress={handleCreateRoom}
        disabled={loading || Boolean(issue)}
      />
    </AppScreen>
  );
}
