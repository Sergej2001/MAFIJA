import { RoomEntryScreen } from '../components/investigation/RoomEntryScreen';
import { InvestigationButton, InvestigationInput } from '../components/investigation/controls';
import { InvestigationNotice } from '../components/investigation/dossiers';
import { investigationLobby } from '../i18n/investigationLobby';
import { useAudio } from '../audio/AudioProvider';
import { useRef, useState } from 'react';
import { useRouter } from 'expo-router';

import { useLanguage } from '../i18n/LanguageContext';
import { useRoom } from '../stores/RoomContext';
import { roomService } from '../services/roomService';
import { getApiErrorMessage, getCustomApiErrorMessage } from '../services/apiError';
import { roomSettingsDraft } from '../services/roomSettings';

export default function CreateRoomScreen() {
  const { feedback, markRoomEntry } = useAudio();
  const { t, language } = useLanguage();
  const router = useRouter();
  const { beginSession } = useRoom();

  const [nickname, setNickname] = useState('');
  const settings = roomSettingsDraft({ gameMode: 'EXTENDED', maxPlayers: 8, discussionTime: 120 });
  const copy = investigationLobby[language];
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);

  async function handleCreateRoom() {
    if (submitting.current) return;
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
      setError(getCustomApiErrorMessage(error, language) ?? getApiErrorMessage(error, t.network));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <RoomEntryScreen heading={copy.newCase} stamp={copy.opening} title={copy.createTitle}
      description={copy.createDescription} note={copy.codeNote}>
      <InvestigationInput label={t.common.nickname} placeholder={t.common.nicknamePlaceholder}
        value={nickname} maxLength={20} disabled={loading}
        onChangeText={value => { setNickname(value); setError(''); }} />
      {error ? <InvestigationNotice tone="error" message={error} /> : null}
      <InvestigationButton label={copy.createTitle} onPress={handleCreateRoom} loading={loading} />
    </RoomEntryScreen>
  );
}
