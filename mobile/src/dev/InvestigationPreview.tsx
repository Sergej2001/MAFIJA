import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { InvestigationLanguageChoices } from '../components/investigation/settings';
import { defaults } from '../audio/preferences';
import { InvestigationAudioPreview, InvestigationGeneralPreview } from './InvestigationSettingsPreview';
import type { AudioDemoScenario } from './investigationAudioDemo';

import {
  InvestigationButton, InvestigationCheckbox, InvestigationDialog, InvestigationInput,
  InvestigationRadio, InvestigationSwitch, RoomCodeInput,
} from '../components/investigation/controls';
import {
  InvestigationNotice, PhaseTimer, PlayerDossier, PlayerDossierGrid, RoleDossier,
} from '../components/investigation/dossiers';
import {
  CaseDocument, CaseFolder, DocumentText, EvidenceStamp, InvestigationHeader, InvestigationHeaderActions, InvestigationScreen,
} from '../components/investigation/surfaces';
import type { DossierSelection, DossierStatus, InvestigationLanguage } from '../components/investigation/presentation';
import { investigation } from '../components/investigation/theme';

const copy = {
  sr: {
    developer: 'Razvojne kontrole', audio: 'Audio podešavanja', settings: 'Podešavanja', close: 'Zatvori',
    previewLanguage: 'Jezik previewa', audioScenario: 'Audio scenario',
    scenarios: { host: 'Domaćin', noConsent: 'Domaćin bez saglasnosti', lockedTv: 'TV čeka otključavanje',
      recipient: 'Primalac predloga', observer: 'Igrač bez predloga' },
    title: 'Mobilni dosije', subtitle: 'Razvojni pregled · samo demonstracioni podaci', gallery: 'Komponente',
    home: 'Početni ekran', lobby: 'Lobi', reveal: 'Otkrivanje uloge', night: 'Noćna akcija', back: 'Nazad',
    create: 'Kreiraj sobu', join: 'Pridruži se sobi', help: 'Kako se igra', room: 'Kod sobe', case: 'Novi slučaj',
    confidential: 'Poverljivo', approved: 'Odobreno', investigation: 'Istraga u toku', closed: 'Slučaj zatvoren',
    eliminated: 'Eliminisan', role: 'Detektiv', roleInfo: 'Izaberi jednog igrača za istragu. Tvoj nalaz ostaje privatan.',
    private: 'Demonstracioni privatni podatak: nema nalaza u ovoj noći.',
    target: 'Izaberi metu', time: 'Preostalo vreme', confirm: 'Potvrdi izbor', cancel: 'Otkaži', leave: 'Napusti sobu',
    leaveQuestion: 'Da li želiš da napustiš ovu demonstraciju?', openDialog: 'Otvori potvrdu izlaska',
    palette: 'Paleta i tipografija', typography: 'Broj predmeta 473820 · čitljiv tekst sa dijakriticima: ČĆŽŠĐ.',
    controls: 'Dugmad i opcije', primary: 'Glavna akcija', secondary: 'Dodatna akcija', outline: 'Pomoćna akcija',
    disabled: 'Onemogućeno', loading: 'Učitavanje', checkbox: 'Prikaz demonstracionog pravila', radio: 'Prva opcija',
    atmosphere: 'Noćna atmosfera', fields: 'Polja za unos', name: 'Nadimak', hint: 'Unesi nadimak', invalid: 'Unesi važeći podatak.',
    optional: 'Opciona napomena', statuses: 'Javni statusi', choices: 'Stanja izbora', items: 'Igrači',
    notices: 'Obaveštenja i pečati', info: 'Ovo je informativna poruka.', success: 'Izbor je sačuvan u demonstraciji.',
    warning: 'Vreme uskoro ističe.', error: 'Podatak nije prihvaćen.', dialog: 'Prikaz dijaloga',
  },
  en: {
    developer: 'Development controls', audio: 'Audio settings', settings: 'Settings', close: 'Close',
    previewLanguage: 'Preview language', audioScenario: 'Audio scenario',
    scenarios: { host: 'Host', noConsent: 'Host without consent', lockedTv: 'TV awaiting unlock',
      recipient: 'Proposal recipient', observer: 'Player without a proposal' },
    title: 'Mobile dossier', subtitle: 'Development preview · demonstration data only', gallery: 'Components',
    home: 'Home screen', lobby: 'Lobby', reveal: 'Role reveal', night: 'Night action', back: 'Back',
    create: 'Create room', join: 'Join room', help: 'How to play', room: 'Room code', case: 'New case',
    confidential: 'Confidential', approved: 'Approved', investigation: 'Investigation underway', closed: 'Case closed',
    eliminated: 'Eliminated', role: 'Detective', roleInfo: 'Choose one player to investigate. Your finding stays private.',
    private: 'Example private information: no findings tonight.',
    target: 'Choose a target', time: 'Time remaining', confirm: 'Confirm selection', cancel: 'Cancel', leave: 'Leave room',
    leaveQuestion: 'Do you want to leave this demonstration?', openDialog: 'Open departure confirmation',
    palette: 'Palette and typography', typography: 'Case number 473820 · Serbian diacritics: ČĆŽŠĐ.',
    controls: 'Buttons and controls', primary: 'Primary action', secondary: 'Secondary action', outline: 'Outline action',
    disabled: 'Disabled', loading: 'Loading', checkbox: 'Show example rule', radio: 'First option',
    atmosphere: 'Night atmosphere', fields: 'Input fields', name: 'Nickname', hint: 'Enter a nickname', invalid: 'Enter a valid value.',
    optional: 'Optional note', statuses: 'Public statuses', choices: 'Selection states', items: 'Players',
    notices: 'Notices and stamps', info: 'This is an informational message.', success: 'The demo selection was saved.',
    warning: 'Time is running out.', error: 'The value was rejected.', dialog: 'Dialog preview',
  },
};

type Page = 'gallery' | 'home' | 'lobby' | 'reveal' | 'night';
const pages: Page[] = ['gallery', 'home', 'lobby', 'reveal', 'night'];
const statuses: DossierStatus[] = ['connected', 'active', 'eliminated', 'departed', 'disconnected'];
const selections: DossierSelection[] = ['available', 'selected', 'unavailable', 'disabled', 'confirmed'];
const roster = [
  'Mila Petrović', 'Aleksandar Petrović-Jovanović', 'Čedomir Đorđević', 'Nina Stojanović',
  'Željko Vuković', 'Lena Kovačević', 'Sara Milošević', 'Viktor Pavićević',
  'Ana Nikolić', 'Vuk Ilić', 'Petar Marković', 'Dunja Božić', 'Nikola Ristić',
  'Tara Pavlović', 'Petra Stanković', 'Ivana Savić', 'Luka Jokić',
  'Anđela Tadić', 'Marko Popović', 'Sofija Lukić',
];
const palette = ['board', 'paper', 'ink', 'red', 'active', 'muted', 'secondary'] as const;

function PreviewContent() {
  const [language, setLanguage] = useState<InvestigationLanguage>('sr');
  const [page, setPage] = useState<Page>('gallery');
  const [count, setCount] = useState(6);
  const [night, setNight] = useState(false);
  const [nickname, setNickname] = useState('');
  const [code, setCode] = useState('473820');
  const [rule, setRule] = useState(true);
  const [radio, setRadio] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [confirmed, setConfirmed] = useState(false);
  const [dialog, setDialog] = useState<'leave' | 'confirm' | null>(null);
  const [panel, setPanel] = useState<'dev' | 'audio' | 'settings' | null>(null);
  const [scenario, setScenario] = useState<AudioDemoScenario>('host');
  const [preferences, setPreferences] = useState(defaults);
  const [appLanguage, setAppLanguage] = useState<InvestigationLanguage>('sr');
  const inRoom = page === 'lobby' || page === 'night';
  const t = copy[language];
  const players = roster.slice(0, count).map((name, index) => ({
    id: String(index), name, host: index === 0, status: statuses[index % statuses.length], language,
  }));
  const subject = <RoleDossier title={t.role} description={t.roleInfo} team="town" stamp={<EvidenceStamp label={t.confidential} />}>
    <DocumentText>{t.private}</DocumentText>
  </RoleDossier>;
  const sizeOptions = <View style={styles.row}>
    {[4, 6, 12, 20].map(value => (
      <InvestigationButton key={value} label={String(value)} variant={value === count ? 'primary' : 'secondary'}
        onPress={() => { setCount(value); setSelected(undefined); setConfirmed(false); }} />
    ))}
  </View>;

  return (
    <InvestigationScreen mode={night || page === 'night' ? 'night' : 'normal'}>
      <InvestigationHeader title={page === 'gallery' ? t.title : t[page]} subtitle={t.subtitle}
        back={page !== 'gallery' ? { label: t.back, onPress: () => setPage('gallery') } : undefined}
        action={inRoom ? <InvestigationHeaderActions
          audio={{ label: t.audio, onPress: () => setPanel('audio') }}
          settings={{ label: t.settings, onPress: () => setPanel('settings') }} /> : undefined} />
      <View style={styles.row}>
        {pages.map(value => <InvestigationButton key={value} label={t[value]} variant={page === value ? 'primary' : 'secondary'}
          onPress={() => { setPage(value); setSelected(undefined); setConfirmed(false); }} />)}
      </View>
      {page === 'gallery' && <>
        <InvestigationButton variant="outline" label={t.developer} onPress={() => setPanel('dev')} />
        <CaseFolder label={t.case}>
          <CaseDocument title={t.palette}>
            <View style={styles.row}>{palette.map(key => (
              <View key={key} style={[styles.swatch, { backgroundColor: investigation.color[key] }]}
                accessible accessibilityLabel={`${key} ${investigation.color[key]}`} />
            ))}</View>
            <DocumentText>{t.typography}</DocumentText>
            <InvestigationSwitch label={t.atmosphere} value={night} onChange={setNight} />
          </CaseDocument>
        </CaseFolder>
        <CaseDocument title={t.controls}>
          <InvestigationButton label={t.primary} icon="→" onPress={() => setPage('lobby')} />
          <InvestigationButton label={t.secondary} variant="secondary" onPress={() => setPage('reveal')} />
          <InvestigationButton label={t.outline} variant="outline" onPress={() => setPage('night')} />
          <InvestigationButton label={t.openDialog} variant="destructive" onPress={() => setDialog('leave')} />
          <InvestigationButton label={t.disabled} disabled onPress={() => {}} />
          <InvestigationButton label={t.loading} loading onPress={() => {}} />
          <InvestigationCheckbox label={t.checkbox} value={rule} onChange={setRule} />
          <InvestigationRadio label={t.radio} value={radio} onChange={setRadio} />
        </CaseDocument>
        <CaseDocument title={t.fields}>
          <InvestigationInput label={t.name} placeholder={t.hint} value={nickname} onChangeText={setNickname} />
          <RoomCodeInput label={t.room} value={code} onChangeText={setCode} error={code.length === 6 ? undefined : t.invalid} />
          <InvestigationInput label={t.optional} disabled />
        </CaseDocument>
        <CaseDocument title={t.statuses}>{sizeOptions}<PlayerDossierGrid players={players} /></CaseDocument>
        <CaseDocument title={t.choices}>
          {selections.map((selection, i) => (
            <PlayerDossier key={selection} name={roster[i]} language={language} status="active"
              selection={selection} variant="horizontal" onPress={() => { setPage('night'); setSelected(String(i)); }} />
          ))}
        </CaseDocument>
        <PhaseTimer label={t.time} seconds={46} totalSeconds={60} />
        <PhaseTimer label={t.time} seconds={4} totalSeconds={60} compact warning />
        <CaseDocument title={t.notices}>
          <InvestigationNotice message={t.info} />
          <InvestigationNotice message={t.success} tone="success" />
          <InvestigationNotice message={t.warning} tone="warning" />
          <InvestigationNotice message={t.error} tone="error" />
          <EvidenceStamp label={t.investigation} />
          <EvidenceStamp label={t.closed} />
          <EvidenceStamp label={t.eliminated} />
          <EvidenceStamp label={t.approved} tone="green" />
        </CaseDocument>
        {subject}
      </>}
      {page === 'home' && <CaseFolder label="MAFIJA">
        <CaseDocument title={t.case}>
          <InvestigationButton label={t.create} onPress={() => setPage('lobby')} />
          <InvestigationButton label={t.join} variant="secondary" onPress={() => setPage('lobby')} />
          <InvestigationButton label={t.help} variant="outline" onPress={() => setPage('reveal')} />
        </CaseDocument>
      </CaseFolder>}
      {page === 'lobby' && <CaseFolder label={t.case}>
        <CaseDocument title={t.room}>
          <RoomCodeInput label={t.room} value={code} onChangeText={setCode} />
          {sizeOptions}
          <PlayerDossierGrid players={players} />
        </CaseDocument>
      </CaseFolder>}
      {page === 'reveal' && <CaseFolder label={t.confidential}>{subject}</CaseFolder>}
      {page === 'night' && <>
        <PhaseTimer label={t.time} seconds={24} totalSeconds={60} />
        <CaseDocument title={t.target} stamp={<EvidenceStamp label={t.confidential} />}>
          <PlayerDossierGrid players={players.map(player => ({
            ...player,
            selection: player.status === 'active' || player.status === 'connected'
              ? selected === player.id ? confirmed ? 'confirmed' : 'selected' : confirmed ? 'disabled' : 'available'
              : 'unavailable',
            onPress: () => setSelected(player.id),
          }))} maximumColumns={2} />
          <InvestigationButton label={t.confirm} disabled={!selected || confirmed} onPress={() => setDialog('confirm')} />
        </CaseDocument>
      </>}
      {panel === 'dev' && <InvestigationDialog presentation="sheet" visible title={t.developer} cancelLabel={t.close} onDismiss={() => setPanel(null)}>
        <CaseDocument title={t.previewLanguage}>
          <InvestigationLanguageChoices language={language} locale={language} change={setLanguage} />
        </CaseDocument>
        <CaseDocument title={t.audioScenario}>
          {(Object.keys(t.scenarios) as AudioDemoScenario[]).map(value => (
            <InvestigationRadio key={value} label={t.scenarios[value]} value={scenario === value}
              onChange={() => setScenario(value)} />
          ))}
        </CaseDocument>
      </InvestigationDialog>}
      {panel === 'audio' && <InvestigationAudioPreview language={language} preferences={preferences}
        setPreferences={setPreferences} scenario={scenario} close={() => setPanel(null)} />}
      {panel === 'settings' && <InvestigationGeneralPreview language={language} preferences={preferences}
        setPreferences={setPreferences} appLanguage={appLanguage} changeLanguage={setAppLanguage} close={() => setPanel(null)}
        leave={inRoom ? () => { setPanel(null); setDialog('leave'); } : undefined} />}
      <InvestigationDialog visible={dialog !== null} title={dialog === 'leave' ? t.leave : t.confirm}
        cancelLabel={t.cancel} onDismiss={() => setDialog(null)}
        confirm={{ label: dialog === 'leave' ? t.leave : t.confirm, destructive: dialog === 'leave',
          onPress: () => { if (dialog === 'confirm') setConfirmed(true); else setPage('home'); setDialog(null); } }}>
        <DocumentText>{dialog === 'leave' ? t.leaveQuestion : players.find(player => player.id === selected)?.name}</DocumentText>
      </InvestigationDialog>
    </InvestigationScreen>
  );
}

export default function InvestigationPreview() {
  return <SafeAreaProvider><PreviewContent /></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: investigation.space.sm },
  swatch: { minWidth: 32, height: 32, borderWidth: 1, borderColor: investigation.color.edge },
});
