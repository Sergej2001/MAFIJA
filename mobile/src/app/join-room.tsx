import { useState } from 'react';
import { Alert } from 'react-native';

import { AppScreen } from '../components/ui/AppScreen';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';
import { useLanguage } from '../i18n/LanguageContext';

export default function JoinRoomScreen() {
  const { t } = useLanguage();

  const [nickname, setNickname] = useState('');
  const [roomCode, setRoomCode] = useState('');

  const [nameError, setNameError] = useState('');
  const [codeError, setCodeError] = useState('');

  function handleJoinRoom() {
    const validName =
      nickname.trim().length >= 2 &&
      nickname.trim().length <= 20;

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

    Alert.alert(
      t.joinRoom.join,
      t.common.comingSoon
    );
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
        error={codeError}
        onChangeText={(value) => {
          setRoomCode(value.replace(/\D/g, ''));
          setCodeError('');
        }}
      />

      <AppButton
        title={t.joinRoom.join}
        onPress={handleJoinRoom}
      />
    </AppScreen>
  );
}