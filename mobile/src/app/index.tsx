import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors } from '../constants/colors';
import {
  Language,
  translations,
} from '../i18n/translations';

export default function HomeScreen() {
  const [language, setLanguage] =
    useState<Language>('sr');

  const t = translations[language].home;

  const showComingSoon = (title: string) => {
    Alert.alert(
      title,
      language === 'sr'
        ? 'Uskoro dostupno.'
        : 'Coming soon.'
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.languageSelector}>
          {(['sr', 'en'] as Language[]).map((item) => (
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
          onPress={() => showComingSoon(t.settings)}
        >
          <Text style={styles.settings}>⚙</Text>
        </Pressable>
      </View>

      <View style={styles.content}>
        <Text style={styles.logo}>♠</Text>

        <Text style={styles.title}>
          {t.title}
        </Text>

        <Text style={styles.subtitle}>
          {t.subtitle}
        </Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          style={styles.primaryButton}
          onPress={() => showComingSoon(t.createGame)}
        >
          <Text style={styles.buttonText}>
            {t.createGame}
          </Text>
        </Pressable>

        <Pressable
          style={styles.secondaryButton}
          onPress={() => showComingSoon(t.joinGame)}
        >
          <Text style={styles.buttonText}>
            {t.joinGame}
          </Text>
        </Pressable>

        <Pressable
          style={styles.rulesButton}
          onPress={() => showComingSoon(t.howToPlay)}
        >
          <Text style={styles.rulesText}>
            {t.howToPlay}
          </Text>
        </Pressable>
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

  primaryButton: {
    backgroundColor: Colors.primary,
    paddingVertical: 20,
    borderRadius: 16,
    alignItems: 'center',
  },

  secondaryButton: {
    backgroundColor: Colors.surface,
    paddingVertical: 20,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },

  buttonText: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700',
  },

  rulesButton: {
    paddingVertical: 14,
    alignItems: 'center',
  },

  rulesText: {
    color: Colors.textSecondary,
    fontSize: 16,
    fontWeight: '500',
  },

  version: {
    textAlign: 'center',
    color: Colors.textSecondary,
    fontSize: 12,
    paddingBottom: 10,
    opacity: 0.6,
  },
});