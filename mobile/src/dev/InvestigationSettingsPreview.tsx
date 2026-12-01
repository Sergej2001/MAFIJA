import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { Slider } from '@expo/ui/community/slider';
import { StyleSheet, Text, View } from 'react-native';

import { AUDIO_CATEGORIES, defaults } from '../audio/preferences';
import type { Preferences } from '../audio/preferences';
import { InvestigationButton, InvestigationDialog, InvestigationSwitch } from '../components/investigation/controls';
import { InvestigationNotice } from '../components/investigation/dossiers';
import { CaseDocument, DocumentText } from '../components/investigation/surfaces';
import type { InvestigationLanguage } from '../components/investigation/presentation';
import { investigation } from '../components/investigation/theme';
import { InvestigationIcon } from '../components/investigation/InvestigationIcon';
import { gameTranslations } from '../i18n/gameTranslations';
import { applyDemoCategorySwitch, audioDemoState, demoMix } from './investigationAudioDemo';
import type { AudioDemoScenario, DemoDevice, DemoMix } from './investigationAudioDemo';

const copy = {
  sr: {
    audio: 'Zvuk', current: 'Trenutno izabran', names: { sr: 'Srpski', en: 'Engleski' }, on: 'Uključeno', off: 'Isključeno', settings: 'Podešavanja', close: 'Zatvori', room: 'Zvuk partije', personal: 'Lični zvuk',
    main: 'Glavni audio uređaj', devices: 'Audio uređaji', ready: 'Spreman', consented: 'Ima saglasnost',
    noConsent: 'Bez saglasnosti', locked: 'Čeka otključavanje TV zvuka', pending: 'Predlog · čeka odgovor',
    allow: 'Daj saglasnost za javni zvuk', withdraw: 'Povuci saglasnost', accept: 'Prihvati', decline: 'Odbij', cancel: 'Otkaži predlog',
    master: 'Ukupna jačina', music: 'Muzika', ambience: 'Ambijent', effects: 'Zvučni efekti', narrator: 'Narator',
    narratorLanguage: 'Jezik javnog naratora', appLanguage: 'Jezik aplikacije (demo)', saved: 'Sačuvana jačina',
    publicMix: 'Javni miks sobe', save: 'Sačuvaj javni miks', reset: 'Vrati podrazumevane vrednosti',
    zero: 'Isključivanje kategorije u javnom miksu postavlja njenu jačinu na 0%.',
    vibration: 'Vibracije', rules: 'Pomoć i pravila', roles: 'Pregled uloga', leave: 'Napusti sobu',
    rulesHint: 'Pomoć i pravila · uskoro dostupno.', hostOnly: 'Domaćin bira uređaj i podešava javni miks i jezik naratora.',
    demo: 'Demonstracioni prikaz', active: 'Aktivno', sound: 'Javni zvuk u tihom režimu (iPhone)',
  },
  en: {
    audio: 'Sound', current: 'Currently selected', names: { sr: 'Serbian', en: 'English' }, on: 'On', off: 'Off', settings: 'Settings', close: 'Close', room: 'Game audio', personal: 'Personal audio',
    main: 'Main audio device', devices: 'Audio devices', ready: 'Ready', consented: 'Consented',
    noConsent: 'No consent', locked: 'Waiting for TV audio unlock', pending: 'Proposal · awaiting response',
    allow: 'Consent to public audio', withdraw: 'Withdraw consent', accept: 'Accept', decline: 'Decline', cancel: 'Cancel proposal',
    master: 'Master volume', music: 'Music', ambience: 'Ambience', effects: 'Sound effects', narrator: 'Narrator',
    narratorLanguage: 'Public narrator language', appLanguage: 'App language (demo)', saved: 'Saved volume',
    publicMix: 'Room public mix', save: 'Save public mix', reset: 'Restore defaults',
    zero: 'Turning off a public category sets its mix volume to 0%.',
    vibration: 'Vibration', rules: 'Help and rules', roles: 'Role overview', leave: 'Leave room',
    rulesHint: 'Help and rules · coming soon.', hostOnly: 'The host chooses the device, public mix and narrator language.',
    demo: 'Demonstration', active: 'Active', sound: 'Public audio in Silent Mode (iPhone)',
  },
};
const categoryKeys = ['music', 'ambience', 'effects', 'narrator'] as const;
const deviceName = { iphone: 'iPhone · Mila', other: 'iPhone · Aleksandar', tv: 'Cinema Party TV' };
const devices: DemoDevice[] = ['iphone', 'other', 'tv'];

export function InvestigationLanguageChoices({ language, locale, change }: {
  language: InvestigationLanguage; locale: InvestigationLanguage; change?: (language: InvestigationLanguage) => void;
}) {
  const t = copy[locale];
  return (
    <View style={styles.language}>
      <Text aria-live="polite" style={styles.currentLanguage}>{t.current}: {t.names[language]}</Text>
      {change && <View style={styles.row}>
        {(['sr', 'en'] as const).map(option => (
          <InvestigationButton key={option} label={t.names[option]} icon={option === language ? '✓' : undefined}
            variant={option === language ? 'primary' : 'paper'} selected={option === language} onPress={() => change(option)} />
        ))}
      </View>}
    </View>
  );
}

function PanelSwitch({ label, value, onChange, language }: {
  label: string; value: boolean; onChange: (value: boolean) => void; language: InvestigationLanguage;
}) {
  return <InvestigationSwitch label={label} value={value} onChange={onChange} statusLabel={value ? copy[language].on : copy[language].off} />;
}

function Volume({ label, value, change }: { label: string; value: number; change: (value: number) => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <View>
      <View style={styles.volumeLabel}>
        <Text style={styles.volumeName}>{label}</Text>
        <Text style={styles.percentage}>{value}%</Text>
      </View>
      <View style={[styles.volumeControl, focused && styles.volumeFocus]}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
        {/* The platform slider keeps its input and accessibility behavior while the track stays themed. */}
        <View aria-hidden pointerEvents="none" style={styles.trackFrame}>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${value}%` }]} />
            <View style={[styles.thumb, { left: `${value}%` }]} />
          </View>
        </View>
        <Slider accessibilityLabel={label} value={value} minimumValue={0} maximumValue={100}
          step={1} minimumTrackTintColor={investigation.color.accent} maximumTrackTintColor={investigation.color.muted}
          thumbTintColor={investigation.color.accent} style={styles.slider} onValueChange={change} />
      </View>
    </View>
  );
}

type PersonalProps = {
  language: InvestigationLanguage;
  preferences: Preferences;
  setPreferences: Dispatch<SetStateAction<Preferences>>;
};

export function InvestigationAudioPreview({ language, preferences, setPreferences, scenario, close }: PersonalProps & {
  scenario: AudioDemoScenario; close: () => void;
}) {
  const t = copy[language];
  const fixture = audioDemoState(scenario);
  const self: DemoDevice = scenario === 'recipient' || scenario === 'observer' ? 'other' : 'iphone';
  const [tab, setTab] = useState<'room' | 'personal'>('room');
  const [active, setActive] = useState(fixture.active);
  const [proposal, setProposal] = useState<DemoDevice | null>(fixture.proposal);
  const [consent, setConsent] = useState(fixture.consent);
  const [silentModeConsent, setSilentModeConsent] = useState(false);
  const [narrator, setNarrator] = useState<InvestigationLanguage>('sr');
  const [mix, setMix] = useState<DemoMix>(demoMix);
  const [savedMix, setSavedMix] = useState<DemoMix>(demoMix);
  const [lastVolumes, setLastVolumes] = useState(demoMix);
  const changed = Object.keys(mix).some(key => mix[key as keyof DemoMix] !== savedMix[key as keyof DemoMix]);
  const canRespond = !fixture.host && proposal === self;
  function changeMix(key: keyof DemoMix, value: number) {
    setMix(current => ({ ...current, [key]: value }));
    if (value > 0) setLastVolumes(current => ({ ...current, [key]: value }));
  }
  function choose(device: DemoDevice) {
    if (device === self && consent) setActive(device);
    else setProposal(device);
  }

  return (
    <InvestigationDialog visible presentation="sheet" title={t.audio} titleIcon={<InvestigationIcon name="volume" color={investigation.color.accent} />} cancelLabel={t.close} onDismiss={close}>
      <View style={styles.row}>
        <InvestigationButton label={t.room} selected={tab === 'room'} variant={tab === 'room' ? 'primary' : 'paper'} onPress={() => setTab('room')} />
        <InvestigationButton label={t.personal} selected={tab === 'personal'} variant={tab === 'personal' ? 'primary' : 'paper'} onPress={() => setTab('personal')} />
      </View>
      {tab === 'room' ? <>
        <CaseDocument title={t.main}>
          <Text style={styles.deviceTitle}>{deviceName[active]}</Text>
          <InvestigationNotice tone="success" message={t.active} />
        </CaseDocument>
        <CaseDocument title={t.devices}>
          {fixture.host ? devices.filter(device => device !== self || consent).map(device => {
            const status = device === 'tv' && !fixture.tvReady ? t.locked
              : device === active ? t.active : device === self ? t.consented : device === 'tv' ? t.ready : t.noConsent;
            return <InvestigationButton key={device} variant="paper" label={`${deviceName[device]} · ${status}`}
              disabled={device === active || device === proposal || (device === 'tv' && !fixture.tvReady)}
              onPress={() => choose(device)} />;
          }) : <DocumentText>{t.hostOnly}</DocumentText>}
          {proposal && <DocumentText>{t.pending} · {deviceName[proposal]}</DocumentText>}
          {fixture.host && proposal && <InvestigationButton label={t.cancel} variant="paper" onPress={() => setProposal(null)} />}
          {canRespond && <>
            <InvestigationButton label={t.accept} onPress={() => { setConsent(true); setActive(self); setProposal(null); }} />
            <InvestigationButton label={t.decline} variant="paper" onPress={() => setProposal(null)} />
          </>}
          {fixture.host && !consent && <InvestigationButton label={t.allow} onPress={() => setConsent(true)} />}
          {consent && <InvestigationButton label={t.withdraw} variant="paper" onPress={() => setConsent(false)} />}
          <PanelSwitch language={language} label={t.sound} value={silentModeConsent} onChange={setSilentModeConsent} />
        </CaseDocument>
        <CaseDocument title={t.narratorLanguage}>
          <InvestigationLanguageChoices language={narrator} locale={language} change={fixture.host ? setNarrator : undefined} />
        </CaseDocument>
        {fixture.host && <CaseDocument title={t.publicMix}>
          <Volume label={t.master} value={mix.master} change={value => changeMix('master', value)} />
          {categoryKeys.map(key => (
            <View key={key} style={styles.category}>
              <PanelSwitch language={language} label={t[key]} value={mix[key] > 0}
                onChange={enabled => changeMix(key, applyDemoCategorySwitch(mix[key], lastVolumes[key], enabled))} />
              <Volume label={t[key]} value={mix[key]} change={value => changeMix(key, value)} />
            </View>
          ))}
          <DocumentText>{t.zero}</DocumentText>
          <InvestigationButton label={t.save} variant="paper" disabled={!changed} onPress={() => setSavedMix(mix)} />
        </CaseDocument>}
      </> : <CaseDocument title={t.personal}>
        {AUDIO_CATEGORIES.map((category, index) => {
          const label = t[categoryKeys[index]];
          const preference = preferences[category];
          return <View key={category} style={styles.category}>
            <PanelSwitch language={language} label={label} value={preference.enabled}
              onChange={enabled => setPreferences(current => ({ ...current, [category]: { ...current[category], enabled } }))} />
            <Volume label={preference.enabled ? label : `${label} · ${t.saved}`} value={Math.round(preference.volume * 100)}
              change={value => setPreferences(current => ({ ...current, [category]: { ...current[category], volume: value / 100 } }))} />
          </View>;
        })}
        <PanelSwitch language={language} label={t.vibration} value={preferences.vibration}
          onChange={vibration => setPreferences(current => ({ ...current, vibration }))} />
        <InvestigationButton label={t.reset} variant="paper" onPress={() => setPreferences(defaults())} />
      </CaseDocument>}
    </InvestigationDialog>
  );
}

export function InvestigationGeneralPreview({ language, preferences, setPreferences, appLanguage, changeLanguage, close, leave }: PersonalProps & {
  appLanguage: InvestigationLanguage; changeLanguage: (language: InvestigationLanguage) => void; close: () => void; leave?: () => void;
}) {
  const t = copy[language];
  const [details, setDetails] = useState<'rules' | 'roles'>();
  return (
    <InvestigationDialog visible presentation="sheet" title={t.settings} titleIcon={<InvestigationIcon name="settings" color={investigation.color.accent} />} cancelLabel={t.close} onDismiss={close}>
      <CaseDocument title={t.appLanguage}>
        <InvestigationLanguageChoices language={appLanguage} locale={language} change={changeLanguage} />
        <PanelSwitch language={language} label={t.vibration} value={preferences.vibration}
          onChange={vibration => setPreferences(current => ({ ...current, vibration }))} />
      </CaseDocument>
      <View aria-hidden style={styles.divider} />
      <CaseDocument title={t.rules}>
        <InvestigationButton label={t.rules} variant="paper" icon="?" onPress={() => setDetails(details === 'rules' ? undefined : 'rules')} />
        {details === 'rules' && <DocumentText>{t.rulesHint}</DocumentText>}
        <InvestigationButton label={t.roles} variant="paper" icon="▤" onPress={() => setDetails(details === 'roles' ? undefined : 'roles')} />
        {details === 'roles' && Object.values(gameTranslations[language].roles).map(role => (
          <DocumentText key={role.name}>{role.name}</DocumentText>
        ))}
      </CaseDocument>
      {leave && <InvestigationButton label={t.leave} variant="destructiveOutline" icon="↪" onPress={leave} />}
    </InvestigationDialog>
  );
}

const { color, size, space, text } = investigation;
const styles = StyleSheet.create({
  language: { gap: space.sm },
  currentLanguage: { color: color.ink, fontSize: text.body, fontWeight: '700' },
  deviceTitle: { color: color.ink, fontSize: text.subtitle, fontWeight: '800' },
  divider: { borderBottomWidth: investigation.border.line, borderColor: color.muted },
  volumeLabel: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  volumeName: { flexShrink: 1, fontSize: text.body, color: color.ink },
  percentage: { fontSize: text.body, fontWeight: '800', color: color.accent, fontVariant: ['tabular-nums'] },
  volumeControl: { height: size.touch, borderWidth: investigation.border.line, borderColor: 'transparent' },
  volumeFocus: { borderColor: color.focus },
  trackFrame: { ...StyleSheet.absoluteFill, justifyContent: 'center', paddingHorizontal: space.md },
  track: { height: 5, backgroundColor: color.muted, borderRadius: 3 },
  fill: { height: '100%', backgroundColor: color.accent, borderRadius: 3 },
  thumb: { position: 'absolute', top: -6, marginLeft: -8, width: 16, height: 16, borderRadius: 8, backgroundColor: color.accent },

  row: { flexDirection: 'row', flexWrap: 'wrap', gap: investigation.space.sm },
  slider: { height: size.touch, width: '100%', margin: 0, opacity: 0.01 },
  category: { gap: investigation.space.xs, paddingBottom: investigation.space.sm, borderBottomWidth: 1, borderColor: investigation.color.muted },
});
