import {
  View,
  Text,
  StyleSheet,
  Pressable,
} from 'react-native';

import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors } from '../constants/colors';
import { AppButton } from '../components/ui/AppButton';
import { useLanguage } from '../i18n/LanguageContext';

export default function HomeScreen() {
  const router = useRouter();

  const { language, setLanguage, t } = useLanguage();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.languageSelector}>
          {(['sr', 'en'] as const).map((item) => (
            <Pressable
              key={item}
              onPress={() => setLanguage(item)}
              style={[
                styles.languageButton,
                language === item &&
                  styles.activeLanguage,
              ]}
            >
              <Text
                style={[
                  styles.languageText,
                  language === item &&
                    styles.activeLanguageText,
                ]}
              >
                {item.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          accessibilityLabel={t.home.settings}
          accessibilityRole="button"
          onPress={() => router.push('/settings')}
        >
          <Text style={styles.settings}>⚙</Text>
        </Pressable>
      </View>

      <View style={styles.content}>
        <Text style={styles.logo}>♠</Text>

        <Text style={styles.title}>
          {t.home.title}
        </Text>

        <Text style={styles.subtitle}>
          {t.home.subtitle}
        </Text>
      </View>

      <View style={styles.actions}>
        <AppButton
          title={t.home.createGame}
          onPress={() => router.push('/create-room')}
        />

        <AppButton
          title={t.home.joinGame}
          variant="secondary"
          onPress={() => router.push('/join-room')}
        />

        <AppButton
          title={t.home.howToPlay}
          variant="text"
          onPress={() => router.push('/rules')}
        />
      </View>

      <Text style={styles.version}>
        v0.1.0 · Alpha
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: 24,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
  },

  languageSelector: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 4,
  },

  languageButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },

  activeLanguage: {
    backgroundColor: Colors.gold,
  },

  languageText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },

  activeLanguageText: {
    color: Colors.background,
  },

  settings: {
    color: Colors.gold,
    fontSize: 30,
  },

  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  logo: {
    fontSize: 110,
    color: Colors.gold,
    marginBottom: 16,
  },

  title: {
    fontSize: 52,
    fontWeight: '900',
    color: Colors.gold,
    letterSpacing: 5,
  },

  subtitle: {
    color: Colors.textSecondary,
    fontSize: 17,
    marginTop: 12,
    letterSpacing: 1,
  },

  actions: {
    gap: 14,
    paddingBottom: 24,
  },

  version: {
    textAlign: 'center',
    color: Colors.textSecondary,
    fontSize: 12,
    paddingBottom: 10,
    opacity: 0.6,
  },
});