import { HelpRouteLinks } from '../components/help/HelpNavigation';
import { useRouter } from 'expo-router';
import type { Href } from 'expo-router';

import { AUDIO_PILOT_ENABLED } from '../audio/AudioProvider';
import { InvestigationButton } from '../components/investigation/controls';
import { InvestigationIcon } from '../components/investigation/InvestigationIcon';
import { InvestigationLanguageChoices } from '../components/investigation/settings';
import { CaseDocument, CaseFolder, InvestigationHeader, InvestigationScreen } from '../components/investigation/surfaces';
import { investigation } from '../components/investigation/theme';
import { AudioPreferenceControls } from '../components/ui/AudioPreferenceControls';
import { useLanguage } from '../i18n/LanguageContext';

export default function SettingsScreen() {
  const { language, setLanguage, t } = useLanguage();
  const router = useRouter();

  return (
    <InvestigationScreen>
      <InvestigationHeader title={t.settings.title}
        back={{ label: t.common.back, onPress: () => router.canGoBack() ? router.back() : router.replace('/') }}
        action={<InvestigationIcon name="settings" color={investigation.color.light} />} />
      <CaseFolder label={t.settings.general}>
        <CaseDocument title={t.settings.language}>
          <InvestigationLanguageChoices language={language} locale={language} change={setLanguage} />
        </CaseDocument>
      </CaseFolder>
      <CaseDocument title={t.settings.audio}>
        <AudioPreferenceControls appearance="investigation" />
      </CaseDocument>
      <HelpRouteLinks />
      {AUDIO_PILOT_ENABLED && (
        <InvestigationButton label={t.settings.audioPilot} variant="outline" onPress={() => router.push('/audio-pilot' as Href)} />
      )}
    </InvestigationScreen>
  );
}
