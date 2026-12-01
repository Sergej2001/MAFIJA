import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { AudioPreferenceControls } from '../components/ui/AudioPreferenceControls';
import { AppButton } from '../components/ui/AppButton';
import { Colors } from '../constants/colors';
import { useLanguage } from '../i18n/LanguageContext';
import { useRoom } from '../stores/RoomContext';
import { useAudio } from './AudioProvider';
import { CinemaMixControls } from './CinemaMixControls';
import { InvestigationButton } from '../components/investigation/controls';
import { PanelSwitch, InvestigationLanguageChoices } from '../components/investigation/settings';
import { investigation } from '../components/investigation/theme';
import { CaseDocument } from '../components/investigation/surfaces';
import { investigationLobby } from '../i18n/investigationLobby';
import { cancelProposalCommand } from './roomAudioApi';

const labels = {
  sr: {
    title: 'Glavni audio uređaj', none: 'Nema aktivnog uređaja', transfer: 'Prenos reprodukcije',
    waiting: 'Čeka odgovor', available: 'Spreman', consent: 'Ima saglasnost', unavailable: 'Bez saglasnosti',
    optIn: 'Daj saglasnost za javni zvuk', accept: 'Prihvati', decline: 'Odbij', cancel: 'Otkaži predlog', withdraw: 'Povuci saglasnost',
    pilot: 'Eksperimentalni prenos · dozvoli javni zvuk i u tihom režimu', active: 'Pilot reprodukcija aktivna',
    settings: 'Audio podešavanja sobe', local: 'Lični zvuk i vibracije',
    narrator: 'Jezik javnog naratora',
    tv: 'Cinema Party TV', chooseTv: 'Prebaci zvuk na TV', tvNotReady: 'TV čeka otključavanje zvuka',
    failed: 'Zahtev nije prihvaćen. Proveri najnovije stanje sobe.',
  },
  en: {
    title: 'Main audio device', none: 'No active device', transfer: 'Transferring playback',
    waiting: 'Awaiting response', available: 'Ready', consent: 'Consented', unavailable: 'No consent',
    optIn: 'Consent to public audio', accept: 'Accept', decline: 'Decline', cancel: 'Cancel proposal', withdraw: 'Withdraw consent',
    pilot: 'Experimental transfer · allow public audio in Silent Mode', active: 'Pilot playback active',
    settings: 'Room audio settings', local: 'Personal sound and vibration',
    narrator: 'Public narrator language',
    tv: 'Cinema Party TV', chooseTv: 'Move sound to TV', tvNotReady: 'TV sound is locked',
    failed: 'Request rejected. Check the latest room state.',
  },
};

export function RoomAudioPanel() {
  const { session } = useRoom();
  const { language } = useLanguage();
  const [localOpen, setLocalOpen] = useState(false);
  if (!session) return null;

  return (
    <View style={styles.panel}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: localOpen }}
        style={styles.localToggle} onPress={() => setLocalOpen(open => !open)}>
        <Text style={styles.localLabel}>{labels[language].local}</Text>
      </Pressable>
      {localOpen && <AudioPreferenceControls />}
      <SharedRoomAudioControls />
    </View>
  );
}

export function InvestigationRoomAudio() {
  return <SharedRoomAudioControls themed />;
}

function SharedRoomAudioControls({ themed = false }: { themed?: boolean } = {}) {
  const { session } = useRoom();
  const { roomAudio, transferPilotSupported, ready } = useAudio();
  const { language } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const t = labels[language];
  const { status, send } = roomAudio;
  if (!session || !status) return themed
    ? <Text style={styles.paperInk}>{investigationLobby[language].unavailableAudio}</Text> : null;
  const self = session.playerId;
  const players = session.room.players;
  const host = players.some(player => player.id === self && player.host);
  const granted = status.members.find(member => member.playerId === self)?.consent;
  const request = status.proposal;
  const cinema = status.cinema;
  const name = (id: string | null) => id && id === cinema?.deviceId ? t.tv : players.find(player => player.id === id)?.nickname;
  function action(label: string, onPress: () => void, options: { variant?: 'text' | 'secondary'; disabled?: boolean } = {}) {
    const { disabled, variant } = options;
    return themed ? <InvestigationButton label={label} onPress={onPress} disabled={disabled} variant="paper" />
      : <AppButton title={label} onPress={onPress} disabled={disabled} variant={variant} />;
  }
  const ink = themed ? styles.paperInk : styles.info;
  const activeDevice = status.transferring ? t.transfer : name(status.activePlayerId) ?? t.none;
  return (
    <View style={themed ? styles.paper : styles.shared}>
      {!themed && action(t.settings, () => setExpanded(value => !value), { variant: 'text' })}
      {themed ? <CaseDocument title={t.title}><Text style={styles.paperInk}>{activeDevice}</Text></CaseDocument>
        : <Text style={ink}>{t.title} · {activeDevice}</Text>}
      {(themed || expanded || request?.playerId === self) && <>
        {themed && host ? <CaseDocument title={t.narrator}>
          <InvestigationLanguageChoices language={status.narratorLanguage} locale={language}
            change={value => { if (value !== status.narratorLanguage) send({ action: 'SET_NARRATOR_LANGUAGE', narratorLanguage: value, revision: status.revision }); }} />
        </CaseDocument> : <Text style={ink}>{t.narrator} · {status.narratorLanguage === 'en' ? 'English' : 'Srpski'}</Text>}
        {!themed && host && <View style={styles.buttons}>
          {(['sr', 'en'] as const).map(value => (
            <View key={value}>{action(value === 'sr' ? 'Srpski' : 'English',
              () => send({ action: 'SET_NARRATOR_LANGUAGE', narratorLanguage: value, revision: status.revision }),
              { variant: 'secondary', disabled: status.narratorLanguage === value })}</View>
          ))}
        </View>}
        {cinema?.deviceId && <Text style={ink}>{t.tv} · {cinema.ready ? t.available : t.tvNotReady}</Text>}
        {host && cinema?.deviceId && action(t.chooseTv, () =>
          send({ action: 'SELECT_TV', playerId: cinema.deviceId!, revision: status.revision }),
          { variant: 'secondary', disabled: !cinema.ready || status.activePlayerId === cinema.deviceId || request?.playerId === cinema.deviceId })}
        {host && cinema && <CinemaMixControls themed={themed} mix={cinema.mix}
          save={mix => send({ action: 'SET_CINEMA_MIX', mix, revision: status.revision })} />}
        {request && <Text style={ink}>{t.waiting} · {name(request.playerId)}</Text>}
        {host && !granted && action(t.optIn, () => send({ action: 'ACCEPT' }), { variant: 'secondary' })}
        {host && request && action(t.cancel, () => {
          const command = cancelProposalCommand(status);
          if (command) send(command);
        }, { variant: 'secondary' })}
        {request?.playerId === self && <View style={themed ? styles.paper : styles.buttons}>
          {action(t.accept, () => send({ action: 'ACCEPT', requestId: request.requestId, revision: status.revision }))}
          {action(t.decline, () => send({ action: 'DECLINE', requestId: request.requestId, revision: status.revision }), { variant: 'secondary' })}
        </View>}
        {granted && action(t.withdraw, () => send({ action: 'WITHDRAW' }), { variant: 'secondary' })}
        {transferPilotSupported && (themed ?
          <PanelSwitch label={t.pilot} value={roomAudio.pilotReady} disabled={!ready} onChange={roomAudio.setPilotReady} language={language} />
          : <View style={styles.buttons}>
            <Text style={[styles.info, { flex: 1 }]}>{t.pilot}</Text>
            <Switch accessibilityLabel={t.pilot} value={roomAudio.pilotReady} disabled={!ready} onValueChange={roomAudio.setPilotReady} />
          </View>)}
        {roomAudio.playing && <Text style={ink}>{t.active}</Text>}
        {host && status.members.filter(member => member.playerId !== self || granted).map(member => (
          <View key={member.playerId}>{action(
            `${name(member.playerId) ?? '…'} · ${member.available ? t.available : member.consent ? t.consent : t.unavailable}`,
            () => send({ action: 'SELECT', playerId: member.playerId, revision: status.revision }), { variant: 'text' })}</View>
        ))}
        {roomAudio.error && <Text style={themed ? styles.paperError : styles.error}>{t.failed}</Text>}
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { gap: investigation.space.sm },
  paperInk: { color: investigation.color.ink, fontSize: investigation.text.body },
  paperError: { color: investigation.color.destructive, fontSize: investigation.text.body },
  panel: { borderRadius: 10, padding: 8, gap: 4, backgroundColor: Colors.surface },
  shared: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: Colors.border, gap: 4 },
  localToggle: { minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 },
  localLabel: { color: Colors.gold, fontWeight: '600', textAlign: 'center' },
  info: { color: Colors.textSecondary, textAlign: 'center' },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 6 },
  error: { color: Colors.error, textAlign: 'center' },
});
