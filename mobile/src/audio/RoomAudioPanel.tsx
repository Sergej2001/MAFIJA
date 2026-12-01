import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { AudioPreferenceControls } from '../components/ui/AudioPreferenceControls';
import { AppButton } from '../components/ui/AppButton';
import { Colors } from '../constants/colors';
import { useLanguage } from '../i18n/LanguageContext';
import { useRoom } from '../stores/RoomContext';
import { useAudio } from './AudioProvider';
import { CinemaMixControls } from './CinemaMixControls';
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

function SharedRoomAudioControls() {
  const { session } = useRoom();
  const { roomAudio, transferPilotSupported, ready } = useAudio();
  const { language } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const t = labels[language];
  const { status, send } = roomAudio;
  if (!session || !status) return null;
  const self = session.playerId;
  const players = session.room.players;
  const host = players.some(player => player.id === self && player.host);
  const granted = status.members.find(member => member.playerId === self)?.consent;
  const request = status.proposal;
  const cinema = status.cinema;
  const name = (id: string | null) => id && id === cinema?.deviceId ? t.tv : players.find(player => player.id === id)?.nickname;
  return (
    <View style={styles.shared}>
      <AppButton variant="text" title={t.settings} onPress={() => setExpanded(value => !value)} />
      <Text style={styles.info}>{t.title} · {status.transferring ? t.transfer : name(status.activePlayerId) ?? t.none}</Text>
      {(expanded || request?.playerId === self) && <>
        <Text style={styles.info}>{t.narrator} · {status.narratorLanguage === 'en' ? 'English' : 'Srpski'}</Text>
        {host && <View style={styles.buttons}>
          {(['sr', 'en'] as const).map(value => (
            <AppButton key={value} title={value === 'sr' ? 'Srpski' : 'English'}
              variant="secondary" disabled={status.narratorLanguage === value}
              onPress={() => send({ action: 'SET_NARRATOR_LANGUAGE', narratorLanguage: value, revision: status.revision })} />
          ))}
        </View>}
        {cinema?.deviceId && <Text style={styles.info}>{t.tv} · {cinema.ready ? t.available : t.tvNotReady}</Text>}
        {host && cinema?.deviceId && <AppButton variant="secondary" title={t.chooseTv}
          disabled={!cinema.ready || status.activePlayerId === cinema.deviceId || request?.playerId === cinema.deviceId}
          onPress={() => send({ action: 'SELECT_TV', playerId: cinema.deviceId!, revision: status.revision })} />}
        {host && cinema && <CinemaMixControls mix={cinema.mix}
          save={mix => send({ action: 'SET_CINEMA_MIX', mix, revision: status.revision })} />}
        {request && <Text style={styles.info}>{t.waiting} · {name(request.playerId)}</Text>}
        {host && !granted && <AppButton variant="secondary" title={t.optIn} onPress={() => send({ action: 'ACCEPT' })} />}
        {host && request && <AppButton variant="secondary" title={t.cancel} onPress={() => {
          const command = cancelProposalCommand(status);
          if (command) send(command);
        }} />}
        {request?.playerId === self && <View style={styles.buttons}>
          <AppButton title={t.accept} onPress={() => send({ action: 'ACCEPT', requestId: request.requestId, revision: status.revision })} />
          <AppButton variant="secondary" title={t.decline} onPress={() => send({ action: 'DECLINE', requestId: request.requestId, revision: status.revision })} />
        </View>}
        {granted && <AppButton variant="secondary" title={t.withdraw} onPress={() => send({ action: 'WITHDRAW' })} />}
        {transferPilotSupported && <View style={styles.buttons}>
          <Text style={[styles.info, { flex: 1 }]}>{t.pilot}</Text>
          <Switch accessibilityLabel={t.pilot} value={roomAudio.pilotReady} disabled={!ready} onValueChange={roomAudio.setPilotReady} />
        </View>}
        {roomAudio.playing && <Text style={styles.info}>{t.active}</Text>}
        {host && status.members.filter(member => member.playerId !== self || granted).map(member => (
          <AppButton key={member.playerId} variant="text"
            title={`${name(member.playerId) ?? '…'} · ${member.available ? t.available : member.consent ? t.consent : t.unavailable}`}
            onPress={() => send({ action: 'SELECT', playerId: member.playerId, revision: status.revision })} />
        ))}
        {roomAudio.error && <Text style={styles.error}>{t.failed}</Text>}
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 10, padding: 8, gap: 4, backgroundColor: Colors.surface },
  shared: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: Colors.border, gap: 4 },
  localToggle: { minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 },
  localLabel: { color: Colors.gold, fontWeight: '600', textAlign: 'center' },
  info: { color: Colors.textSecondary, textAlign: 'center' },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 6 },
  error: { color: Colors.error, textAlign: 'center' },
});
