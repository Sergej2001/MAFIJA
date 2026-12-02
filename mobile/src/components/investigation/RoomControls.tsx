import { useState } from 'react';
import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useOptionalAudio } from '../../audio/AudioProvider';
import { InvestigationRoomAudio } from '../../audio/RoomAudioPanel';
import { useLanguage } from '../../i18n/LanguageContext';
import { investigationLobby } from '../../i18n/investigationLobby';
import { useRoom } from '../../stores/RoomContext';
import { AudioPreferenceControls } from '../ui/AudioPreferenceControls';
import { CinemaHostPanel, isCinemaHost } from '../cinema/CinemaHostPanel';
import { Guide, RoleArchive, RoleDetails } from '../help/HelpContent';
import type { HelpSection } from '../help/HelpContent';
import { HelpLinks } from '../help/HelpNavigation';
import { helpCopy } from '../../i18n/helpTranslations';
import type { Role, Team } from '../../types/game';
import { InvestigationButton, InvestigationDialog } from './controls';
import { InvestigationIcon } from './InvestigationIcon';
import { InvestigationLanguageChoices } from './settings';
import { CaseDocument, InvestigationHeader, InvestigationHeaderActions } from './surfaces';
import { investigation } from './theme';

const cinemaLabel = 'Cinema Party TV';

export function RoomControls({ onBack, onLeave, leaveLabel, leaveDisabled, inGame = false, roleCard }: {
  onBack?: () => void; onLeave?: () => void; leaveLabel?: string; leaveDisabled?: boolean;
  inGame?: boolean; roleCard?: ReactNode;
}) {
  const { t, language, setLanguage } = useLanguage();
  const { session } = useRoom();
  const audio = useOptionalAudio();
  const copy = investigationLobby[language];
  const [panel, setPanel] = useState<'tools' | 'audio' | 'settings' | 'cinema' | HelpSection | null>(null);
  const [audioTab, setAudioTab] = useState<'room' | 'personal'>('room');
  const [helpRole, setHelpRole] = useState<Role>();
  const [helpFilter, setHelpFilter] = useState<Team | 'ALL'>('ALL');
  const help = panel === 'guide' || panel === 'archive' ? panel : null;
  function openHelp(section: HelpSection) {
    setHelpRole(undefined);
    setHelpFilter('ALL');
    setPanel(section);
  }
  function closeSettingsView() {
    if (helpRole) setHelpRole(undefined);
    else setPanel(help ? 'settings' : null);
  }
  const incomingProposal = audio?.roomAudio.status?.proposal?.playerId === session?.playerId && Boolean(session);
  const showCinema = isCinemaHost(session);
  const actions = <InvestigationHeaderActions
    audio={{ label: copy.audio, onPress: () => setPanel('audio') }}
    settings={{ label: t.settings.title, onPress: () => setPanel('settings') }}
    cinema={showCinema ? { label: cinemaLabel, onPress: () => setPanel('cinema') } : undefined}
    vertical />;
  const selected = panel === 'cinema' && !showCinema ? null : panel;
  const panelTitle = selected === 'tools' ? copy.controls : selected === 'audio' ? copy.audio
    : selected === 'cinema' ? cinemaLabel : help ? helpCopy[language][help] : t.settings.title;
  const panelIcon = selected === 'tools' ? 'more' : selected === 'audio' ? 'volume' : selected === 'cinema' ? 'tv'
    : help === 'archive' ? 'archive' : help === 'guide' ? 'book' : 'settings';
  const menu = <InvestigationButton label={copy.controls} variant="outline" iconOnly expanded={selected !== null}
    icon={<InvestigationIcon name="more" color={investigation.color.light} size={16} />}
    onPress={() => setPanel('tools')} />;

  return <>
    <InvestigationHeader title={<Image accessible accessibilityRole="image" accessibilityLabel="MAFIJA"
      source={require('../../../assets/visual/brand/mafija-mark.png')} resizeMode="contain" style={styles.mark} />}
      back={onBack ? { label: t.common.back, onPress: onBack } : undefined}
      leading={inGame ? menu : undefined}
      action={inGame ? roleCard : menu} />
    {incomingProposal && <InvestigationButton variant="paper" label={copy.audioProposal}
      onPress={() => { setAudioTab('room'); setPanel('audio'); }} />}
    {selected && <InvestigationDialog visible
      presentation={selected === 'tools' ? 'menu' : 'popover'} title={panelTitle}
      alignStart={inGame}
      titleIcon={<InvestigationIcon name={panelIcon} color={investigation.color.accent} />}
      closeIcon={selected === 'audio' || selected === 'settings'}
      dismissAtTop={help !== null} contentKey={helpRole ?? selected}
      cancelLabel={help ? t.common.back : copy.close} onDismiss={closeSettingsView}>
      {selected === 'tools' && actions}
      {selected === 'cinema' && <CinemaHostPanel investigationStyle embedded />}
      {selected === 'audio' && <>
        <View style={styles.actions}>
          <InvestigationButton label={copy.roomAudio} selected={audioTab === 'room'} variant={audioTab === 'room' ? 'primary' : 'paper'}
            onPress={() => setAudioTab('room')} />
          <InvestigationButton label={copy.personal} selected={audioTab === 'personal'} variant={audioTab === 'personal' ? 'primary' : 'paper'}
            onPress={() => setAudioTab('personal')} />
        </View>
        {audioTab === 'room' ? <InvestigationRoomAudio /> :
          <CaseDocument title={copy.personal}><AudioPreferenceControls appearance="investigation" /></CaseDocument>}
      </>}
      {selected === 'guide' && <Guide />}
      {selected === 'archive' && (helpRole
        ? <RoleDetails role={helpRole} /> : <RoleArchive filter={helpFilter} onFilter={setHelpFilter} onRole={setHelpRole} />)}
      {selected === 'settings' && <>
        <HelpLinks onOpen={openHelp} />
        <CaseDocument title={t.settings.language}>
          <InvestigationLanguageChoices language={language} locale={language} change={setLanguage} />
        </CaseDocument>
        <CaseDocument title={t.settings.audio}><AudioPreferenceControls appearance="investigation" /></CaseDocument>
        {onLeave && <InvestigationButton label={leaveLabel ?? t.lobby.leave} variant="destructiveOutline" disabled={leaveDisabled}
          onPress={() => { setPanel(null); onLeave(); }} />}
      </>}
    </InvestigationDialog>}
  </>;
}

const styles = StyleSheet.create({
  mark: { width: investigation.size.gameHeader, height: investigation.size.gameHeader },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: investigation.space.sm },
});
