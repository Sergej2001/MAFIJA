import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { Colors } from '../constants/colors';
import { LanguageProvider } from '../i18n/LanguageContext';
import { RoomProvider } from '../stores/RoomContext';

export default function RootLayout() {
  return (
    <LanguageProvider>
      <RoomProvider>
        <StatusBar style="light" />

        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: {
              backgroundColor: Colors.background,
            },
            animation: 'fade',
          }}
        />
      </RoomProvider>
    </LanguageProvider>
  );
}