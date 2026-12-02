import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { gameTranslations } from '../../i18n/gameTranslations';
import { helpCopy } from '../../i18n/helpTranslations';
import { howToPlay } from '../../i18n/howToPlay';
import { dossierRoles, roleDossiers, rolesForTeam } from '../../i18n/roleDossiers';
import { useLanguage } from '../../i18n/LanguageContext';
import type { Role, Team } from '../../types/game';
import { InvestigationButton } from '../investigation/controls';
import { PlayerDossierGrid } from '../investigation/dossiers';
import { RoleCard } from '../investigation/RoleCard';
import { CaseDocument, CaseFolder, DocumentText, EvidenceStamp } from '../investigation/surfaces';
import { investigation } from '../investigation/theme';

export type HelpSection = 'guide' | 'archive';
export const teamTone = { MAFIA: 'mafia', TOWN: 'town', NEUTRAL: 'neutral' } as const;

export function Guide() {
  const { language } = useLanguage();
  const [expanded, setExpanded] = useState<string | null>(howToPlay[0].id);
  return (
    <CaseFolder label={helpCopy[language].contents}>
      {howToPlay.map(chapter => {
        const entry = chapter[language];
        const open = chapter.id === expanded;
        return <CaseDocument key={chapter.id}>
          <InvestigationButton label={entry.title} variant={open ? 'primary' : 'paper'}
            expanded={open} onPress={() => setExpanded(open ? null : chapter.id)} />
          {open && entry.paragraphs.map(paragraph => <DocumentText key={paragraph}>{paragraph}</DocumentText>)}
        </CaseDocument>;
      })}
    </CaseFolder>
  );
}

export function RoleArchive({ filter, onFilter, onRole }: {
  filter: Team | 'ALL'; onFilter: (filter: Team | 'ALL') => void; onRole: (role: Role) => void;
}) {
  const { language } = useLanguage();
  const copy = helpCopy[language];
  const roles = rolesForTeam(filter);
  return <CaseFolder>
    <CaseDocument>
      <View style={styles.filters}>
        {(['ALL', 'MAFIA', 'TOWN', 'NEUTRAL'] as const).map(team => (
          <InvestigationButton key={team} label={team === 'ALL' ? copy.all : copy[team]}
            selected={team === filter} variant={team === filter ? 'primary' : 'paper'}
            onPress={() => onFilter(team)} />
        ))}
      </View>
      <Text accessibilityLiveRegion="polite" style={styles.count}>{copy.count(roles.length, dossierRoles.length)}</Text>
      <PlayerDossierGrid players={roles.map(role => {
        const team = roleDossiers[role].team;
        return {
          id: role, name: gameTranslations[language].roles[role].name, language, status: 'active', portraitRole: role,
          archiveTag: { color: investigation.team[teamTone[team]], teamLabel: copy[team] },
          onPress: () => onRole(role),
        };
      })} />
    </CaseDocument>
  </CaseFolder>;
}

export function RoleDetails({ role }: { role: Role }) {
  const { language } = useLanguage();
  const dossier = roleDossiers[role];
  const copy = helpCopy[language];
  const entry = dossier[language];
  const description = gameTranslations[language].roles[role];
  const victory = entry.victory ?? (dossier.team === 'MAFIA' ? copy.mafiaWin : copy.townWin);

  return <CaseFolder>
    <RoleCard face="front" role={role} team={dossier.team} language={language} />
    <CaseDocument stamp={<EvidenceStamp label={copy[dossier.team]} />}>
      <DocumentText>{description.description}</DocumentText>
      {([
        ['ability', entry.ability], ['timing', entry.timing], ['limits', entry.limits],
        ['interactions', entry.interactions], ['transformation', entry.transformation],
        ['victory', victory], ['tip', entry.tip],
      ] as const).map(([key, body]) => body && (
        <View key={key} style={styles.detail}>
          <Text accessibilityRole="header" style={styles.section}>{copy[key]}</Text>
          <DocumentText>{body}</DocumentText>
        </View>
      ))}
    </CaseDocument>
  </CaseFolder>;
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: investigation.space.sm },
  count: { color: investigation.color.secondary, fontSize: investigation.text.small },
  detail: { gap: investigation.space.xs, paddingTop: investigation.space.sm,
    borderTopWidth: investigation.border.line, borderColor: investigation.color.muted },
  section: { color: investigation.color.ink, fontSize: investigation.text.body, fontWeight: '700' },
});
