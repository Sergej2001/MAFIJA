import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { helpCopy } from '../../i18n/helpTranslations';
import { useLanguage } from '../../i18n/LanguageContext';
import type { Role, Team } from '../../types/game';
import { InvestigationButton } from '../investigation/controls';
import { InvestigationIcon } from '../investigation/InvestigationIcon';
import { InvestigationHeader, InvestigationScreen } from '../investigation/surfaces';
import { investigation } from '../investigation/theme';
import { Guide, RoleArchive, RoleDetails } from './HelpContent';
import type { HelpSection } from './HelpContent';

export function HelpLinks({ onOpen }: { onOpen: (section: HelpSection) => void }) {
  const { language } = useLanguage();
  const copy = helpCopy[language];
  return <View style={styles.links}>
    {(['archive', 'guide'] as const).map(section => (
      <View key={section} style={styles.link}>
        <View style={styles.pin} aria-hidden />
        <InvestigationButton label={copy[section]} variant="paper"
          icon={<InvestigationIcon name={section === 'archive' ? 'archive' : 'book'} color={investigation.color.accent} />}
          onPress={() => onOpen(section)} />
      </View>
    ))}
  </View>;
}

export function HelpRouteLinks() {
  const router = useRouter();
  return <HelpLinks onOpen={section => router.push(section === 'guide' ? '/rules' : '/role-dossiers')} />;
}

export function HelpScreen({ section }: { section: HelpSection }) {
  const router = useRouter();
  const { language, t } = useLanguage();
  const [role, setRole] = useState<Role>();
  const [filter, setFilter] = useState<Team | 'ALL'>('ALL');
  const copy = helpCopy[language];
  function goBack() {
    if (role) setRole(undefined);
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }
  return <InvestigationScreen key={role ?? section}>
    <InvestigationHeader title={copy[section]}
      back={{ label: t.common.back, onPress: goBack }} />
    {section === 'guide' ? <Guide /> :
      role ? <RoleDetails role={role} /> : <RoleArchive filter={filter} onFilter={setFilter} onRole={setRole} />}
  </InvestigationScreen>;
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: investigation.space.sm },
  link: { minWidth: 138, flexGrow: 1, position: 'relative' },
  pin: { zIndex: 1, position: 'absolute', top: -3, left: '50%', width: 7, height: 7,
    borderRadius: 5, backgroundColor: investigation.color.red },
});
