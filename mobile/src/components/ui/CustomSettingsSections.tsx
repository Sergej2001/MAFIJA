import { useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Colors } from '../../constants/colors';
import { useLanguage } from '../../i18n/LanguageContext';
import { customRoomTranslations } from '../../i18n/customRoomTranslations';
import {
  confirmCustomSettingsSection, customSettingsSummary, defaultCustomRules, openCustomSettingsSection, validateCustomRules,
} from '../../services/roomSettings';
import type { CustomSettingsDraft, CustomSettingsSection } from '../../services/roomSettings';
import type { RoomSettings } from '../../types/room';
import { AppButton } from './AppButton';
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
    { section: 'roles', icon: '👥', title: labels.roleSettings,
      summary: `${labels.mafiaCount} ${summary.mafia} · ${labels.requiredSpecialists} ${summary.required}` },
    { section: 'timing', icon: '⏱', title: labels.timingAndRules,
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
            <Text style={styles.icon}>{card.icon}</Text>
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
              </ScrollView>
              <View style={styles.footer}>
                {roleIssue && <Text accessibilityLiveRegion="polite" style={styles.error}>{labels.errors[roleIssue]}</Text>}
                <View style={styles.actions}>
                  <View style={styles.action}>
                    <AppButton title={t.lobby.cancel} variant="secondary" onPress={cancel} />
                  </View>
                  <View style={styles.action}>
                    <AppButton
                      title={labels.confirmSection}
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
    backgroundColor: Colors.surface, borderColor: Colors.border, borderWidth: 1, borderRadius: 14,
  },
  icon: { fontSize: 22 },
  cardText: { flex: 1, gap: 4 },
  heading: { color: Colors.text, fontSize: 16, fontWeight: '700' },
  summary: { color: Colors.textSecondary, fontSize: 13 },
  arrow: { color: Colors.gold, fontSize: 24 },
  dimmed: { opacity: 0.6 },
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, gap: 18 },
  title: { color: Colors.gold, fontSize: 24, fontWeight: '800' },
  footer: { paddingHorizontal: 16, paddingVertical: 8, gap: 8, backgroundColor: Colors.background },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1 },
  error: { color: Colors.error, fontSize: 14 },
});
