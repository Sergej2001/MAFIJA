import { CinemaHostPanel } from '../components/cinema/CinemaHostPanel';
import { LobbyRoomAudio } from '../audio/RoomAudioPanel';
import { useAudio } from '../audio/AudioProvider';
import { InvestigationButton, InvestigationDialog } from '../components/investigation/controls';
import { InvestigationNotice, PlayerDossierGrid } from '../components/investigation/dossiers';
import { CaseDocument, CaseFolder, displayFont, DocumentText, InvestigationHeader, InvestigationHeaderActions, InvestigationScreen } from '../components/investigation/surfaces';
import { InvestigationIcon } from '../components/investigation/InvestigationIcon';
import { InvestigationLanguageChoices } from '../components/investigation/settings';
import { lobbyDossiers, roomCodeForSharing } from '../components/investigation/lobbyPresentation';
import { investigation } from '../components/investigation/theme';
import { AudioPreferenceControls } from '../components/ui/AudioPreferenceControls';
import { investigationLobby } from '../i18n/investigationLobby';
import { useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
  Clipboard,
  Platform,
  Alert,
  Share,
} from 'react-native';

import { useRouter, Redirect } from 'expo-router';
import { CustomPhaseForm } from '../components/ui/CustomPhaseForm';
import { CustomRulesForm } from '../components/ui/CustomRulesForm';
import { LobbySettingsEditor } from '../components/ui/LobbySettingsEditor';
import { useRoom } from '../stores/RoomContext';
import { useLanguage } from '../i18n/LanguageContext';
import { gameTranslations } from '../i18n/gameTranslations';
import { customRoomTranslations, modeLabelKeys } from '../i18n/customRoomTranslations';

import {
  ApiError,
  roomService,
} from '../services/roomService';

import { getApiErrorMessage, getCustomApiErrorMessage } from '../services/apiError';
import { canEditRoomSettings, defaultCustomRules, validateCustomRules } from '../services/roomSettings';
import type { RoomSession } from '../types/room';

export default function LobbyScreen() {
  const { session } = useRoom();
  if (!session) return <Redirect href="/" />;
  if (session.room.status !== 'WAITING') return <Redirect href="/game" />;
  return <WaitingLobby key={`${session.room.id}:${session.playerId}`} session={session} />;
}

function WaitingLobby({ session }: { session: RoomSession }) {
  const router = useRouter();

  const {
    clearSession,
    refreshRoom,
    connectionError,
  } = useRoom();

  const { t, language, setLanguage } = useLanguage();
  const { roomAudio } = useAudio();
  const copy = investigationLobby[language];
  const [panel, setPanel] = useState<'audio' | 'settings' | null>(null);
  const [audioTab, setAudioTab] = useState<'room' | 'personal'>('room');
  const [copyStatus, setCopyStatus] = useState<'copied' | 'copyError'>();
  const [confirmLeave, setConfirmLeave] = useState(false);

  const g = gameTranslations[language];

  const [leaving, setLeaving] =
    useState(false);

  const [starting, setStarting] =
    useState(false);

  const [editing, setEditing] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const {
    room,
    playerId,
    sessionToken,
  } = session;

  const custom = customRoomTranslations[language];
  const isHost = canEditRoomSettings(room, playerId);
  const customRules = room.settings.gameMode === 'CUSTOM'
    ? room.settings.customRules ?? defaultCustomRules()
    : undefined;
  const startIssue = customRules && validateCustomRules(customRules, room.players.length);
  const canStart = isHost && room.players.length >= 4 && !startIssue &&
    !connectionError && !leaving && !starting && !editing;

  const publicCode = roomCodeForSharing(room.code);
  const players = lobbyDossiers(room, playerId, { you: copy.you, joined: copy.joined, host: t.lobby.host });
  const incomingProposal = roomAudio.status?.proposal?.playerId === playerId;

  async function copyRoomCode() {
    if (!publicCode) return;
    try {
      if (Platform.OS === 'web') await navigator.clipboard.writeText(publicCode);
      else Clipboard.setString(publicCode);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('copyError');
    }
  }

  async function shareRoomCode() {
    if (!publicCode) return;

    try {
      const message = `MAFIJA — ${publicCode}`;
      if (Platform.OS === 'web') {
        if (!navigator.share) {
          await copyRoomCode();
          return;
        }
        await navigator.share({ text: message });
      } else await Share.share({ message });
    } catch {
      Alert.alert(
        t.network.error,
        t.network.serverError
      );
    }
  }

  function returnHome() {

    clearSession(sessionToken);
    router.replace('/');
  }

  async function startGame() {

    if (!canStart) return;

    setStarting(true);

    try {

      await roomService.startGame(room.code, sessionToken);
      refreshRoom();

    } catch (error) {

      const message =
        getCustomApiErrorMessage(error, language) ?? (error instanceof ApiError &&
        error.status === 403
          ? g.hostOnly
          : error instanceof ApiError &&
              error.status === 409
            ? g.startError
            : getApiErrorMessage(
                error,
                t.network
              ));

      Alert.alert(
        t.network.error,
        message
      );

    } finally {

      setStarting(false);
    }
  }

  async function leaveRoom() {

    if (leaving || starting || editing) return;

    setLeaving(true);

    try {

      await roomService.leaveRoom(
        room.code,
        sessionToken
      );

      returnHome();

    } catch (error) {

      if (
        error instanceof ApiError &&
        (error.status === 404 ||
          error.status === 401)
      ) {
        returnHome();
        return;
      }

      Alert.alert(
        t.network.error,
        getApiErrorMessage(
          error,
          t.network
        )
      );

    } finally {

      setLeaving(false);
    }
  }

  const stopLeave = leaving || starting || editing;
  const startReason = room.players.length < 4 ? t.lobby.minPlayers
    : startIssue ? custom.errors[startIssue]
    : connectionError ? t.reconnection.offline
    : editing ? copy.editBeforeStart : undefined;

  function showLeave() {
    if (!stopLeave) { setPanel(null); setConfirmLeave(true); }
  }

  return (
    <InvestigationScreen footer={isHost ? <View style={styles.footer}>
      {startReason && <Text aria-live="polite" style={styles.footerReason}>{startReason}</Text>}
      <InvestigationButton label={copy.start} onPress={() => void startGame()} disabled={!canStart} loading={starting} />
    </View> : undefined}>
      <InvestigationHeader title={copy.lobby}
        back={{ label: t.common.back, onPress: showLeave }}
        action={<InvestigationHeaderActions
          audio={{ label: copy.audio, onPress: () => setPanel('audio') }}
          settings={{ label: t.settings.title, onPress: () => setPanel('settings') }} />} />
      {connectionError && <InvestigationNotice tone="warning" message={t.reconnection.offline} />}
      {incomingProposal && <InvestigationButton variant="paper" label={copy.audioProposal}
        onPress={() => { setAudioTab('room'); setPanel('audio'); }} />}
      <CaseFolder>
        <View aria-hidden style={styles.pin} />
        <CaseDocument title={copy.caseNumber}>
          <Text selectable style={styles.code}>{room.code}</Text>
          <View style={styles.actions}>
            <InvestigationButton label={copy.copy} variant="paper" disabled={!publicCode} onPress={() => void copyRoomCode()} />
            <InvestigationButton label={t.lobby.share} variant="paper" disabled={!publicCode || leaving || starting}
              onPress={() => void shareRoomCode()} />
          </View>
          {copyStatus && <InvestigationNotice tone={copyStatus === 'copied' ? 'success' : 'warning'} message={copy[copyStatus]} />}
        </CaseDocument>
      </CaseFolder>
      <CaseDocument title={t.lobby.gameMode}>
        <DocumentText>{t.createRoom[modeLabelKeys[room.settings.gameMode]]}</DocumentText>
        <DocumentText>{t.lobby.discussion} {room.settings.discussionTime} {t.createRoom.seconds}</DocumentText>
        {customRules && !editing && <InvestigationButton label={copy.details} variant="paper" selected={showRules}
          onPress={() => setShowRules(value => !value)} />}
        {isHost && !editing && <InvestigationButton label={copy.configure} variant="paper"
          disabled={leaving || starting || connectionError} onPress={() => setEditing(true)} />}
      </CaseDocument>
      {customRules && !editing && showRules && <View style={styles.cinema}>
        <CustomPhaseForm options={customRules} discussionTime={room.settings.discussionTime} />
        <CustomRulesForm rules={customRules} capacity={room.settings.maxPlayers} />
      </View>}
      {isHost && editing && <LobbySettingsEditor room={room} sessionToken={sessionToken} offline={connectionError}
        onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); refreshRoom(); }} />}
      <CaseDocument title={copy.dossiers}>
        <DocumentText>{room.players.length} / {room.settings.maxPlayers}</DocumentText>
        <PlayerDossierGrid players={players.map(player => ({ ...player, language }))} />
      </CaseDocument>
      {isHost && <View style={styles.cinema}>
        <View style={styles.actions}>
          <InvestigationIcon name="tv" color={investigation.color.light} />
          <Text style={styles.cinemaTitle}>Cinema Party TV</Text>
        </View>
        <CinemaHostPanel investigationStyle />
      </View>}
      {!isHost && <CaseDocument><DocumentText>{copy.waiting}</DocumentText></CaseDocument>}
      <InvestigationButton label={t.lobby.leave} variant="destructiveOutline" onPress={showLeave} disabled={stopLeave} loading={leaving} />
      {panel === 'audio' && <InvestigationDialog visible presentation="sheet" title={copy.audio}
        titleIcon={<InvestigationIcon name="volume" color={investigation.color.accent} />}
        cancelLabel={copy.close} onDismiss={() => setPanel(null)}>
        <View style={styles.actions}>
          <InvestigationButton label={copy.roomAudio} selected={audioTab === 'room'} variant={audioTab === 'room' ? 'primary' : 'paper'}
            onPress={() => setAudioTab('room')} />
          <InvestigationButton label={copy.personal} selected={audioTab === 'personal'} variant={audioTab === 'personal' ? 'primary' : 'paper'}
            onPress={() => setAudioTab('personal')} />
        </View>
        {audioTab === 'room' ? <LobbyRoomAudio /> :
          <CaseDocument title={copy.personal}><AudioPreferenceControls appearance="investigation" /></CaseDocument>}
      </InvestigationDialog>}
      {panel === 'settings' && <InvestigationDialog visible presentation="sheet" title={t.settings.title}
        titleIcon={<InvestigationIcon name="settings" color={investigation.color.accent} />}
        cancelLabel={copy.close} onDismiss={() => setPanel(null)}>
        <CaseDocument title={t.settings.language}>
          <InvestigationLanguageChoices language={language} locale={language} change={setLanguage} />
        </CaseDocument>
        <CaseDocument title={t.settings.audio}><AudioPreferenceControls appearance="investigation" /></CaseDocument>
        <InvestigationButton label={t.lobby.leave} variant="destructiveOutline" disabled={stopLeave} onPress={showLeave} />
      </InvestigationDialog>}
      <InvestigationDialog visible={confirmLeave} title={t.lobby.leaveTitle} cancelLabel={t.lobby.cancel}
        onDismiss={() => setConfirmLeave(false)}
        confirm={{ label: t.lobby.leave, destructive: true, onPress: () => { setConfirmLeave(false); void leaveRoom(); } }}>
        <DocumentText>{isHost ? t.lobby.leaveHostConfirmation : t.lobby.leaveConfirmation}</DocumentText>
      </InvestigationDialog>
    </InvestigationScreen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: investigation.space.sm },
  pin: { width: 8, height: 8, borderRadius: 4, backgroundColor: investigation.color.red, alignSelf: 'center' },
  code: { color: investigation.color.accent, fontFamily: displayFont, fontSize: 36, fontWeight: '800',
    fontVariant: ['tabular-nums'], textAlign: 'center', letterSpacing: 2 },
  cinema: { padding: investigation.space.md, gap: investigation.space.sm,
    backgroundColor: investigation.color.board, borderWidth: 1, borderColor: investigation.color.edge },
  cinemaTitle: { color: investigation.color.light, fontFamily: displayFont, fontSize: investigation.text.subtitle, fontWeight: '700' },
  footer: { gap: investigation.space.xs, paddingBottom: investigation.space.xs },
  footerReason: { color: investigation.color.light, fontSize: investigation.text.small },
});
