import { Image, StyleSheet, Text, View } from 'react-native';

import catalogue from '../../../assets/visual/index.json';
import { gameTranslations } from '../../i18n/gameTranslations';
import type { Role, Team } from '../../types/game';
import { roleIllustration } from './roleIllustration';
import { displayFont, Grain } from './surfaces';
import { investigation } from './theme';

const { color, space, border } = investigation;
const dossierNumbers = Object.keys(catalogue);
const teamColors = { MAFIA: investigation.team.mafia, TOWN: investigation.team.town, NEUTRAL: investigation.team.neutral };

export const roleCardFrame = {
  width: '100%', maxWidth: 252, aspectRatio: 1025 / 1534, alignSelf: 'center',
} as const;

type RoleCardProps = ({ face: 'back' } |
  { face: 'front'; role: Role; team: Team; language: 'sr' | 'en' }) & { maxWidth?: number };

export function RoleCard(props: RoleCardProps) {
  const frame = props.maxWidth === undefined ? roleCardFrame : [roleCardFrame, { maxWidth: props.maxWidth }];
  if (props.face === 'back') return (
    <View aria-hidden style={[frame, styles.back]}>
      <Image source={require('../../../assets/visual/originals/mafija-role-card-back.png')}
        resizeMode="contain" style={styles.image} />
    </View>
  );

  const { role, team, language } = props;
  const copy = gameTranslations[language];
  const ink = teamColors[team];
  const number = String(dossierNumbers.indexOf(role) + 1).padStart(2, '0');
  const portrait = roleIllustration(role, 'portrait');
  return (
    <View style={[frame, styles.front, { borderColor: ink }]}>
      <Grain paper />
      <View style={styles.index}>
        <View aria-hidden style={styles.pin} />
        <Text style={styles.number}>{copy.roleDossier} {number}</Text>
      </View>
      <View style={styles.portrait} aria-hidden>
        {portrait && <Image key={role} source={portrait} resizeMode="contain" style={styles.image} />}
      </View>
      <Text accessibilityRole="header" numberOfLines={2} adjustsFontSizeToFit
        style={[styles.name, { color: ink }]}>{copy.roles[role].name}</Text>
      <Text numberOfLines={2} adjustsFontSizeToFit style={[styles.team, { color: ink }]}>{copy.teams[team]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { overflow: 'hidden', backgroundColor: '#080606', borderRadius: border.corner },
  front: {
    overflow: 'hidden', backgroundColor: color.paper, borderWidth: border.strong,
    borderRadius: border.corner, padding: space.sm, gap: space.xs,
  },
  index: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs },
  pin: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.red },
  number: { color: color.secondary, fontFamily: displayFont, fontSize: 11, fontWeight: '700' },
  portrait: { flex: 1, minHeight: 0, overflow: 'hidden', backgroundColor: color.paperLight,
    borderWidth: border.line, borderColor: color.edge },
  image: { width: '100%', height: '100%' },
  name: { textAlign: 'center', fontSize: 21, fontWeight: '800', fontFamily: displayFont },
  team: { textAlign: 'center', fontSize: 13, fontWeight: '700' },
});
