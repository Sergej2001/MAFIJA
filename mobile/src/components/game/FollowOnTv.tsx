import { StyleSheet, Text } from 'react-native';

import { Colors } from '../../constants/colors';
import { useLanguage } from '../../i18n/LanguageContext';

export default function FollowOnTv() {
  const { language } = useLanguage();
  return <Text style={styles.message}>
    {language === 'sr' ? 'Prati igru na televizoru.' : 'Follow the game on the TV.'}
  </Text>;
}

const styles = StyleSheet.create({
  message: { color: Colors.textSecondary, textAlign: 'center', fontSize: 16, paddingVertical: 12 },
});
