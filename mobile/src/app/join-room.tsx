import { RoomEntryScreen } from '../components/investigation/RoomEntryScreen';
import { InvestigationButton, InvestigationInput, RoomCodeInput } from '../components/investigation/controls';
import { InvestigationNotice } from '../components/investigation/dossiers';
import { investigationLobby } from '../i18n/investigationLobby';
import { useAudio } from '../audio/AudioProvider';
import { useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';


import { useLanguage } from '../i18n/LanguageContext';
import { useRoom } from '../stores/RoomContext';
import { roomService } from '../services/roomService';
import { getApiErrorMessage } from '../services/apiError';

export default function JoinRoomScreen() {
  const { t, language } = useLanguage();
  const copy = investigationLobby[language];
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
  const [error, setError] = useState('');
  const submitting = useRef(false);

  async function handleJoinRoom() {
    if (submitting.current) return;
    setError('');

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

    submitting.current = true;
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
      setError(getApiErrorMessage(error, t.network));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <RoomEntryScreen heading={copy.existing} stamp={copy.access} title={copy.joinTitle} note={copy.codeHelp}>
      <InvestigationInput label={t.common.nickname} placeholder={t.common.nicknamePlaceholder}
        value={nickname} maxLength={20} disabled={loading}
        onChangeText={value => { setNickname(value); setNameError(''); setError(''); }} />
      {nameError ? <InvestigationNotice tone="error" message={nameError} /> : null}
      <RoomCodeInput segmented label={copy.sixDigits} value={roomCode} disabled={loading}
        onChangeText={value => { setRoomCode(value); setCodeError(''); setError(''); }} />
      {codeError || error ? <InvestigationNotice tone="error" message={codeError || error} /> : null}
      <InvestigationButton label={t.joinRoom.join} onPress={handleJoinRoom} loading={loading} />
    </RoomEntryScreen>
  );
}
