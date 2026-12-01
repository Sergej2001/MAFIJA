import { useAudio } from '../audio/AudioProvider';
import { useState } from 'react';
import { Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { AppScreen } from '../components/ui/AppScreen';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';

import { useLanguage } from '../i18n/LanguageContext';
import { useRoom } from '../stores/RoomContext';
import { roomService } from '../services/roomService';
import { getApiErrorMessage } from '../services/apiError';

export default function JoinRoomScreen() {
  const { t } = useLanguage();
  const { markRoomEntry } = useAudio();
  const router = useRouter();
  const { beginSession } = useRoom();

  const [nickname, setNickname] = useState('');
  const { roomCode: linkedCode } = useLocalSearchParams<{ roomCode?: string }>();
  const [roomCode, setRoomCode] = useState(() =>
    typeof linkedCode === 'string' && /^\d{6}$/.test(linkedCode) ? linkedCode : '',
  );

  const [nameError, setNameError] = useState('');
  const [codeError, setCodeError] = useState('');

  const [loading, setLoading] = useState(false);

  async function handleJoinRoom() {
    if (loading) return;

    const name = nickname.trim();

    const validName =
      name.length >= 2 &&
      name.length <= 20;

    const validCode = /^\d{6}$/.test(roomCode);

    setNameError(
      validName ? '' : t.createRoom.invalidName
    );

    setCodeError(
      validCode ? '' : t.joinRoom.invalidCode
    );

    if (!validName || !validCode) {
      return;
    }

    setLoading(true);

    try {
      const session = await roomService.joinRoom(
        roomCode,
        {
          nickname: name,
        }
      );

      markRoomEntry('confirm');
      await beginSession(session);

      router.replace('/lobby');
    } catch (error) {
      Alert.alert(
        t.network.error,
        getApiErrorMessage(error, t.network)
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppScreen
      title={t.joinRoom.title}
      subtitle={t.joinRoom.subtitle}
    >
      <AppInput
        label={t.common.nickname}
        placeholder={t.common.nicknamePlaceholder}
        value={nickname}
        maxLength={20}
        editable={!loading}
        error={nameError}
        onChangeText={(value) => {
          setNickname(value);
          setNameError('');
        }}
      />

      <AppInput
        label={t.joinRoom.roomCode}
        placeholder={t.joinRoom.codePlaceholder}
        value={roomCode}
        keyboardType="number-pad"
        maxLength={6}
        editable={!loading}
        error={codeError}
        onChangeText={(value) => {
          setRoomCode(value.replace(/\D/g, ''));
          setCodeError('');
        }}
      />

      <AppButton
        title={
          loading
            ? t.network.loading
            : t.joinRoom.join
        }
        onPress={handleJoinRoom}
        disabled={loading}
      />
    </AppScreen>
  );
}