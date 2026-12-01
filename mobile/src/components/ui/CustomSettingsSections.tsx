import { useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { investigation } from '../investigation/theme';
import { useLanguage } from '../../i18n/LanguageContext';
import { customRoomTranslations } from '../../i18n/customRoomTranslations';
import {
  confirmCustomSettingsSection, customSettingsSummary, defaultCustomRules, openCustomSettingsSection, validateCustomRules,
} from '../../services/roomSettings';
import type { CustomSettingsDraft, CustomSettingsSection } from '../../services/roomSettings';
import type { RoomSettings } from '../../types/room';
import { InvestigationButton } from '../investigation/controls';
import { CaseDocument } from '../investigation/surfaces';
import { InvestigationNotice } from '../investigation/dossiers';
import { CustomPhaseForm } from './CustomPhaseForm';
import { CustomRulesForm } from './CustomRulesForm';

export function CustomSettingsSections({ settings, disabled, onChange }: {
  settings: RoomSettings;
  disabled: boolean;
  onChange: (settings: RoomSettings) => void;
}) {
  const { language, t } = useLanguage();
  const labels = customRoomTranslations[language];
  const [draft, setDraft] = useState<CustomSettingsDraft | null>(null);
  const summary = customSettingsSummary(settings);
  const cards = [
    { section: 'roles', title: labels.roleSettings,
      summary: `${labels.mafiaCount} ${summary.mafia} · ${labels.requiredSpecialists} ${summary.required}` },
    { section: 'timing', title: labels.timingAndRules,
      summary: `${labels.nightSummary} ${summary.night}s · ${t.lobby.discussion} ${summary.discussion}s · ${labels.votingSummary} ${summary.voting}s` },
  ] as const;
  const activeCard = cards.find(card => card.section === draft?.section);

  function open(section: CustomSettingsSection) {
    Keyboard.dismiss();
    setDraft(openCustomSettingsSection(settings, section));
  }

  function cancel() {
    setDraft(null);
  }

  const rules = draft?.settings.customRules ?? defaultCustomRules();
  const roleIssue = draft?.section === 'roles' ? validateCustomRules(rules, settings.maxPlayers) : undefined;

  return (
    <>
      <View style={styles.cards}>
        {cards.map(card => (
          <Pressable
            key={card.section}
            accessibilityRole="button"
            accessibilityLabel={`${card.title}. ${card.summary}`}
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={() => open(card.section)}
            style={({ pressed }) => [styles.card, (pressed || disabled) && styles.dimmed]}
          >
            <View style={styles.cardText}>
              <Text style={styles.heading}>{card.title}</Text>
              <Text style={styles.summary}>{card.summary}</Text>
            </View>
            <Text style={styles.arrow}>›</Text>
          </Pressable>
        ))}
      </View>

      {draft && activeCard && (
        <Modal visible presentationStyle="fullScreen" onRequestClose={cancel}>
          <SafeAreaProvider>
            <SafeAreaView style={styles.screen} accessibilityViewIsModal onAccessibilityEscape={cancel}>
              <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                <Text accessibilityRole="header" style={styles.title}>{activeCard.title}</Text>
                <CaseDocument>
                {draft.section === 'roles' ? (
                  <CustomRulesForm
                    rules={rules}
                    capacity={settings.maxPlayers}
                    onChange={customRules => setDraft({
                      ...draft, settings: { ...draft.settings, customRules },
                    })}
                  />
                ) : (
                  <CustomPhaseForm
                    options={rules}
                    discussionTime={draft.settings.discussionTime}
                    onChange={(options, discussionTime) => setDraft({
                      ...draft, settings: { ...draft.settings, discussionTime, customRules: { ...rules, ...options } },
                    })}
                  />
                )}
                </CaseDocument>
              </ScrollView>
              <View style={styles.footer}>
                {roleIssue && <InvestigationNotice message={labels.errors[roleIssue]} tone="error" />}
                <View style={styles.actions}>
                  <View style={styles.action}>
                    <InvestigationButton label={t.lobby.cancel} variant="outline" onPress={cancel} />
                  </View>
                  <View style={styles.action}>
                    <InvestigationButton
                      label={labels.confirmSection}
                      disabled={disabled || Boolean(roleIssue)}
                      onPress={() => {
                        if (disabled || roleIssue) return;
                        onChange(confirmCustomSettingsSection(settings, draft));
                        cancel();
                      }}
                    />
                  </View>
                </View>
              </View>
            </SafeAreaView>
          </SafeAreaProvider>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  cards: { gap: 10 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, minHeight: 56,
    backgroundColor: investigation.color.paper, borderColor: investigation.color.edge, borderWidth: 1, borderRadius: 14,
  },
  cardText: { flex: 1, gap: 4 },
  heading: { color: investigation.color.ink, fontSize: 16, fontWeight: '700' },
  summary: { color: investigation.color.muted, fontSize: 13 },
  arrow: { color: investigation.color.accent, fontSize: 24 },
  dimmed: { opacity: 0.6 },
  screen: { flex: 1, backgroundColor: investigation.color.board },
  content: { padding: 16, gap: 18, maxWidth: investigation.size.content, width: '100%', alignSelf: 'center' },
  title: { color: investigation.color.light, fontSize: 24, fontWeight: '800' },
  footer: { paddingHorizontal: 16, paddingVertical: 8, gap: 8, backgroundColor: investigation.color.board },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1 },
});
