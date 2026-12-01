import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useLanguage } from '../../i18n/LanguageContext';
import { CaseDocument, CaseFolder, DocumentText, EvidenceStamp, InvestigationHeader, InvestigationScreen } from './surfaces';
import { investigation } from './theme';

export function RoomEntryScreen({ heading, stamp, title, description, note, children }: {
  heading: string; stamp: string; title: string; description?: string; note?: string; children: ReactNode;
}) {
  const router = useRouter();
  const { t } = useLanguage();
  return <InvestigationScreen>
    <InvestigationHeader title={heading} back={{ label: t.common.back, onPress: () => router.canGoBack() ? router.back() : router.replace('/') }} />
    <CaseFolder>
      <View style={styles.pin} aria-hidden />
      <CaseDocument title={title}>
        <EvidenceStamp label={stamp} />
        <View aria-hidden style={styles.line} />
        {description && <DocumentText>{description}</DocumentText>}
        {children}
      </CaseDocument>
    </CaseFolder>
    {note && <CaseDocument><DocumentText>{note}</DocumentText></CaseDocument>}
  </InvestigationScreen>;
}

const styles = StyleSheet.create({
  line: { borderBottomWidth: investigation.border.line, borderColor: investigation.color.muted },
  pin: { width: 8, height: 8, borderRadius: 4, backgroundColor: investigation.color.red, alignSelf: 'center' },
});
