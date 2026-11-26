import { Text, StyleSheet } from 'react-native';

import { AppScreen } from '../components/ui/AppScreen';
import { Colors } from '../constants/colors';
import { useLanguage } from '../i18n/LanguageContext';

export default function RulesScreen() {
  const { t } = useLanguage();

  return (
    <AppScreen
      title={t.rules.title}
      subtitle={t.rules.description}
    >
      <Text style={styles.text}>
        {t.common.comingSoon}
      </Text>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  text: {
    color: Colors.textSecondary,
    fontSize: 16,
  },
});