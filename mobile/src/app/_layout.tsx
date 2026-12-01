import { Text, View } from 'react-native';
import { AudioProvider, AUDIO_PILOT_ENABLED } from '../audio/AudioProvider';
import { useHomeMusic } from '../audio/useHomeMusic';
import { Stack } from 'expo-router';
import { API_CONFIGURED } from '../constants/api';

import { StatusBar } from 'expo-status-bar';

import { Colors } from '../constants/colors';

import {
  LanguageProvider, useLanguage,
} from '../i18n/LanguageContext';

import {
  RoomProvider,
} from '../stores/RoomContext';

import SessionResume from
  '../components/game/SessionResume';

function ConfigurationError() {
  const { language } = useLanguage();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: Colors.background }}>
      <Text accessibilityRole="alert" style={{ color: Colors.textSecondary }}>
        {language === 'sr'
          ? 'API adresa nije pravilno podešena. Postavi EXPO_PUBLIC_API_URL sa putanjom /api. Distribucija zahteva HTTPS.'
          : 'The API address is invalid. Set EXPO_PUBLIC_API_URL with the /api path. Distribution requires HTTPS.'}
      </Text>
    </View>
  );
}

function HomeMusic() {
  useHomeMusic();
  return null;
}

export default function RootLayout() {
  if (__DEV__ && process.env.EXPO_PUBLIC_INVESTIGATION_PREVIEW === '1') {
    // Expo inlines this branch out of release bundles. The preview starts before session providers.
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Keep the preview dependency inside the development guard.
    const InvestigationPreview = require('../dev/InvestigationPreview').default;
    return <InvestigationPreview />;
  }
  return (
    <LanguageProvider>
      {API_CONFIGURED ? (
        <RoomProvider>
          <AudioProvider>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: Colors.background },
                animation: 'fade',
              }}
            >
              <Stack.Protected guard={AUDIO_PILOT_ENABLED}>
                <Stack.Screen name="audio-pilot" />
              </Stack.Protected>
            </Stack>
            <HomeMusic />
            <SessionResume />
          </AudioProvider>
        </RoomProvider>
      ) : <ConfigurationError />}
    </LanguageProvider>
  );
}
