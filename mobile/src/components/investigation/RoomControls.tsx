import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useOptionalAudio } from '../../audio/AudioProvider';
import { InvestigationRoomAudio } from '../../audio/RoomAudioPanel';
import { useLanguage } from '../../i18n/LanguageContext';
import { investigationLobby } from '../../i18n/investigationLobby';
import { useRoom } from '../../stores/RoomContext';
import { AudioPreferenceControls } from '../ui/AudioPreferenceControls';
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

export function RoomControls({ title, onBack, onLeave, leaveLabel, leaveDisabled }: {
  title: string; onBack?: () => void; onLeave?: () => void; leaveLabel?: string; leaveDisabled?: boolean;
}) {
  const { t, language, setLanguage } = useLanguage();
  const { session } = useRoom();
  const audio = useOptionalAudio();
  const copy = investigationLobby[language];
  const [panel, setPanel] = useState<'audio' | 'settings' | HelpSection | null>(null);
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
  return <>
    <InvestigationHeader title={title} back={onBack ? { label: t.common.back, onPress: onBack } : undefined}
      action={<InvestigationHeaderActions
        audio={{ label: copy.audio, onPress: () => setPanel('audio') }}
        settings={{ label: t.settings.title, onPress: () => setPanel('settings') }} />} />
    {incomingProposal && <InvestigationButton variant="paper" label={copy.audioProposal}
      onPress={() => { setAudioTab('room'); setPanel('audio'); }} />}
      {panel === 'audio' && <InvestigationDialog visible presentation="sheet" title={copy.audio}
        titleIcon={<InvestigationIcon name="volume" color={investigation.color.accent} />}
        cancelLabel={copy.close} onDismiss={() => setPanel(null)}>
        <View style={styles.actions}>
          <InvestigationButton label={copy.roomAudio} selected={audioTab === 'room'} variant={audioTab === 'room' ? 'primary' : 'paper'}
            onPress={() => setAudioTab('room')} />
          <InvestigationButton label={copy.personal} selected={audioTab === 'personal'} variant={audioTab === 'personal' ? 'primary' : 'paper'}
            onPress={() => setAudioTab('personal')} />
        </View>
        {audioTab === 'room' ? <InvestigationRoomAudio /> :
          <CaseDocument title={copy.personal}><AudioPreferenceControls appearance="investigation" /></CaseDocument>}
      </InvestigationDialog>}
      {(panel === 'settings' || help) && <InvestigationDialog visible presentation="sheet"
        title={help ? helpCopy[language][help] : t.settings.title}
        titleIcon={<InvestigationIcon name={help === 'archive' ? 'archive' : help === 'guide' ? 'book' : 'settings'}
          color={investigation.color.accent} />}
        dismissAtTop={help !== null} contentKey={helpRole ?? panel ?? undefined}
        cancelLabel={help ? t.common.back : copy.close} onDismiss={closeSettingsView}>
        {help === 'guide' ? <Guide /> : help === 'archive'
          ? helpRole ? <RoleDetails role={helpRole} /> : <RoleArchive filter={helpFilter} onFilter={setHelpFilter} onRole={setHelpRole} />
          : <>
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
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: investigation.space.sm },
});
