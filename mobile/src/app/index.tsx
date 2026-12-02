import { HelpRouteLinks } from '../components/help/HelpNavigation';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { InvestigationButton } from '../components/investigation/controls';
import { InvestigationNotice } from '../components/investigation/dossiers';
import { InvestigationIcon } from '../components/investigation/InvestigationIcon';
import { CaseDocument, CaseFolder, displayFont, DocumentText, InvestigationScreen } from '../components/investigation/surfaces';
import { investigation } from '../components/investigation/theme';
import { useLanguage } from '../i18n/LanguageContext';
import { useRoom } from '../stores/RoomContext';

const { color, space, text, border } = investigation;

export default function HomeScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const { restoring, storageError, sessionLoss, connectionError, retryRestore, dismissSessionLoss } = useRoom();
  const version = Constants.expoConfig?.version;

  return (
    <InvestigationScreen>
      <View style={styles.tools}>
        <InvestigationButton label={t.home.settings} variant="outline" iconOnly
          icon={<InvestigationIcon name="settings" color={color.light} />} onPress={() => router.push('/settings')} />
      </View>
      <View style={styles.brand}>
        <View aria-hidden style={styles.mark}>
          <Text style={styles.monogram}>M</Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>MAFIJA</Text>
        <Text style={styles.subtitle}>{t.home.subtitle}</Text>
      </View>

      <CaseFolder>
        <View aria-hidden style={styles.pin} />
        <CaseDocument title={t.home.local}>
          <DocumentText>{t.home.localDescription}</DocumentText>
          {restoring && <InvestigationNotice message={connectionError ? t.reconnection.offline : t.reconnection.restoring} />}
          {storageError && <InvestigationNotice message={t.reconnection.storageUnavailable} tone="warning" />}
          {(storageError || (restoring && connectionError)) && (
            <InvestigationButton label={t.reconnection.retry} variant="paper" onPress={retryRestore} />
          )}
          {sessionLoss && <>
            <InvestigationNotice message={t.reconnection[sessionLoss]} tone="warning" />
            <InvestigationButton label={t.reconnection.dismiss} variant="paper" onPress={dismissSessionLoss} />
          </>}
          <InvestigationButton label={t.home.createGame} disabled={restoring} onPress={() => router.push('/create-room')} />
          <InvestigationButton label={t.home.joinGame} disabled={restoring} variant="paper" onPress={() => router.push('/join-room')} />
        </CaseDocument>
        <View style={styles.cinema}>
          <Text accessibilityRole="header" style={styles.cinemaTitle}>Cinema Party TV</Text>
          <DocumentText>{t.home.cinemaDescription}</DocumentText>
        </View>
      </CaseFolder>

      <HelpRouteLinks />
      {version && <Text style={styles.version}>{t.home.version} {version}</Text>}
    </InvestigationScreen>
  );
}

const styles = StyleSheet.create({
  tools: { alignItems: 'flex-end' },
  brand: { alignItems: 'center', gap: space.sm, paddingBottom: space.lg },
  mark: { borderWidth: border.strong, borderColor: color.red, paddingHorizontal: space.md, paddingVertical: space.xs },
  monogram: { color: color.light, fontFamily: displayFont, fontSize: text.title, fontWeight: '700' },
  title: { color: color.light, fontFamily: displayFont, fontSize: 44, fontWeight: '700', letterSpacing: 3, textAlign: 'center' },
  subtitle: { color: color.paper, fontFamily: displayFont, fontSize: text.body, textAlign: 'center' },
  pin: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.red, alignSelf: 'center' },
  cinema: { gap: space.xs, padding: space.md, borderTopWidth: border.line, borderColor: color.edge },
  cinemaTitle: { color: color.ink, fontFamily: displayFont, fontSize: text.body, fontWeight: '700' },
  version: { color: color.paper, fontSize: text.small, textAlign: 'center' },
});
