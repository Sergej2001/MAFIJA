import type { ReactNode } from 'react';

import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { Colors } from '../../constants/colors';
import { useLanguage } from '../../i18n/LanguageContext';

type AppScreenProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
};

export function AppScreen({
  title,
  subtitle,
  children,
}: AppScreenProps) {
  const router = useRouter();
  const { t } = useLanguage();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace('/')
          }
          style={styles.backButton}
        >
          <Text style={styles.backText}>
            ← {t.common.back}
          </Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>

          {subtitle && (
            <Text style={styles.subtitle}>
              {subtitle}
            </Text>
          )}
        </View>

        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  content: {
    flexGrow: 1,
    padding: 24,
    gap: 24,
  },

  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
  },

  backText: {
    color: Colors.gold,
    fontSize: 16,
    fontWeight: '600',
  },

  header: {
    gap: 10,
  },

  title: {
    color: Colors.gold,
    fontSize: 32,
    fontWeight: '800',
  },

  subtitle: {
    color: Colors.textSecondary,
    fontSize: 16,
    lineHeight: 24,
  },
});