import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { investigation } from '../investigation/theme';
import { useLanguage } from '../../i18n/LanguageContext';
import { customRoomTranslations } from '../../i18n/customRoomTranslations';
import { gameTranslations } from '../../i18n/gameTranslations';
import {
  changeRoleStatus, resetRoleConfiguration, maxMafia, neutralControlDisabled, requiredCount, roleStatuses,
  specialistGroups, specialistTeams, teamCapacity,
} from '../../services/roomSettings';
import type { SpecialistTeam } from '../../services/roomSettings';
import type { CustomRules } from '../../types/room';
import { InvestigationButton } from '../investigation/controls';
import { SettingCounter, SettingOptions } from './SettingControls';

export function CustomRulesForm({ rules, capacity, disabled = false, onChange }: {
  rules: CustomRules;
  capacity: number;
  disabled?: boolean;
  onChange?: (rules: CustomRules) => void;
}) {
  const { language } = useLanguage();
  const t = customRoomTranslations[language];
  const roles = gameTranslations[language].roles;
  const [expanded, setExpanded] = useState<Partial<Record<SpecialistTeam, boolean>>>({});
  const seats = teamCapacity(rules, capacity);
  const townSeats = seats.optionalNeutral ? `${seats.town - 1}–${seats.town}` : Math.max(0, seats.town);
  const requiredNeutral = requiredCount(rules, 'NEUTRAL') > 0;

  return (
    <View style={styles.form}>
      {onChange && (
        <>
          <Text style={styles.label}>{t.mafiaCount}</Text>
          <SettingCounter
            label={t.mafiaCount}
            value={rules.mafiaCount}
            min={1}
            max={maxMafia(capacity)}
            disabled={disabled}
            onChange={mafiaCount => onChange({ ...rules, mafiaCount })}
          />
          <Text style={styles.hint}>{t.range} 1–{maxMafia(capacity)}</Text>
          <View style={styles.legend}>
            {roleStatuses.map(status => (
              <Text style={styles.hint} key={status}>{t.statusLabels[status]} · {t.statusDescriptions[status]}</Text>
            ))}
          </View>
        </>
      )}

      <View style={styles.legend}>
        <Text style={styles.label}>{t.teamSummary} · {t.capacityPreview}</Text>
        <Text style={styles.hint}>
          {t.teams.MAFIA} {seats.mafia} · {t.teams.TOWN} {townSeats}
        </Text>
        <Text style={styles.hint}>
          {seats.requiredNeutral ? t.neutralRequired : seats.optionalNeutral ? t.neutralOptional : t.neutralNone}
        </Text>
      </View>

      {specialistTeams.map(team => {
        const basic = team === 'MAFIA' ? 'MAFIOSO' : team === 'TOWN' ? 'CIVILIAN' : undefined;
        const open = expanded[team] ?? false;
        return (
          <View key={team} style={styles.group}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              style={styles.groupHeader}
              onPress={() => setExpanded(previous => ({ ...previous, [team]: !previous[team] }))}
            >
              <Text style={styles.label}>{t.teams[team]} · {t.requiredCount} {requiredCount(rules, team)}</Text>
              <Text style={styles.chevron}>{open ? '▴' : '▾'}</Text>
            </Pressable>
            {open && (
              <View style={styles.groupContent}>
                {basic && <Text style={styles.hint}>{roles[basic].name} · {t.automatic}</Text>}
                {team === 'NEUTRAL' && capacity < 8 && <Text style={styles.hint}>{t.neutralThreshold}</Text>}
                {team === 'NEUTRAL' && capacity >= 8 && requiredNeutral && (
                  <Text style={styles.hint}>{t.oneRequiredNeutral}</Text>
                )}
                {specialistGroups[team].map(role => {
                  const locked = neutralControlDisabled(rules, role, capacity);
                  return (
                    <View key={role} style={[styles.row, onChange && locked && styles.dimmed]}>
                      <Text style={styles.label}>
                        {roles[role].name}{!onChange && ` · ${t.statusLabels[rules.roleStatuses[role]]}`}
                      </Text>
                      {onChange && (
                        <SettingOptions
                          context={roles[role].name}
                          values={roleStatuses}
                          selected={rules.roleStatuses[role]}
                          label={status => t.statusLabels[status]}
                          disabled={disabled || locked}
                          onSelect={status => onChange(changeRoleStatus(rules, role, status, capacity))}
                        />
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        );
      })}
      {onChange && (
        <InvestigationButton label={t.defaults} variant="paper" disabled={disabled} onPress={() => onChange(resetRoleConfiguration(rules))} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 10 },
  label: { color: investigation.color.ink, fontSize: 15, fontWeight: '600' },
  hint: { color: investigation.color.secondary, fontSize: 14 },
  legend: { gap: 5 },
  group: { backgroundColor: investigation.color.paper, borderColor: investigation.color.edge, borderWidth: 1, borderRadius: 12 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12, minHeight: 48 },
  chevron: { color: investigation.color.accent, fontSize: 18 },
  groupContent: { paddingHorizontal: 12, paddingBottom: 12, gap: 12 },
  row: { gap: 6 },
  dimmed: { opacity: 0.65 },
});
