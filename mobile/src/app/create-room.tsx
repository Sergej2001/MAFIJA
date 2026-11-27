import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
} from 'react-native';

import { useRouter } from 'expo-router';

import { AppScreen } from '../components/ui/AppScreen';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';

import { Colors } from '../constants/colors';
import { useLanguage } from '../i18n/LanguageContext';
import { useRoom } from '../stores/RoomContext';
import { roomService } from '../services/roomService';
import { getApiErrorMessage } from '../services/apiError';

type GameMode = 'classic' | 'extended';

export default function CreateRoomScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const { beginSession } = useRoom();

  const [nickname, setNickname] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [discussionTime, setDiscussionTime] = useState(120);
  const [gameMode, setGameMode] =
    useState<GameMode>('extended');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleCreateRoom() {
    if (loading) return;

    const name = nickname.trim();

    if (name.length < 2 || name.length > 20) {
      setError(t.createRoom.invalidName);
      return;
    }

    setError('');
    setLoading(true);

    try {
      const session = await roomService.createRoom({
        nickname: name,
        maxPlayers,
        discussionTime,
        gameMode:
          gameMode === 'classic'
            ? 'CLASSIC'
            : 'EXTENDED',
      });

      await beginSession(session);

      router.replace('/lobby');
    } catch (error) {
      Alert.alert(
        t.network.error,
        getApiErrorMessage(error, t.network)
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppScreen
      title={t.createRoom.title}
      subtitle={t.createRoom.subtitle}
    >
      <AppInput
        label={t.common.nickname}
        placeholder={t.common.nicknamePlaceholder}
        value={nickname}
        maxLength={20}
        editable={!loading}
        error={error}
        onChangeText={(value) => {
          setNickname(value);
          setError('');
        }}
      />

      <View style={styles.section}>
        <Text style={styles.label}>
          {t.createRoom.maxPlayers}
        </Text>

        <View style={styles.counter}>
          <Pressable
            accessibilityRole="button"
            style={[
              styles.counterButton,
              (maxPlayers <= 4 || loading) &&
                styles.disabledButton,
            ]}
            disabled={maxPlayers <= 4 || loading}
            onPress={() =>
              setMaxPlayers((value) =>
                Math.max(4, value - 1)
              )
            }
          >
            <Text style={styles.counterSymbol}>−</Text>
          </Pressable>

          <Text style={styles.counterValue}>
            {maxPlayers}
          </Text>

          <Pressable
            accessibilityRole="button"
            style={[
              styles.counterButton,
              (maxPlayers >= 20 || loading) &&
                styles.disabledButton,
            ]}
            disabled={maxPlayers >= 20 || loading}
            onPress={() =>
              setMaxPlayers((value) =>
                Math.min(20, value + 1)
              )
            }
          >
            <Text style={styles.counterSymbol}>+</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>
          {t.createRoom.discussionTime}
        </Text>

        <View style={styles.options}>
          {[60, 120, 180].map((time) => (
            <Pressable
              key={time}
              accessibilityRole="button"
              accessibilityState={{
                selected: discussionTime === time,
                disabled: loading,
              }}
              disabled={loading}
              onPress={() => setDiscussionTime(time)}
              style={[
                styles.option,
                discussionTime === time &&
                  styles.selectedOption,
              ]}
            >
              <Text
                style={[
                  styles.optionText,
                  discussionTime === time &&
                    styles.selectedText,
                ]}
              >
                {time}s
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>
          {t.createRoom.gameMode}
        </Text>

        <View style={styles.options}>
          {(['classic', 'extended'] as const).map(
            (mode) => (
              <Pressable
                key={mode}
                accessibilityRole="button"
                accessibilityState={{
                  selected: gameMode === mode,
                  disabled: loading,
                }}
                disabled={loading}
                onPress={() => setGameMode(mode)}
                style={[
                  styles.option,
                  gameMode === mode &&
                    styles.selectedOption,
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    gameMode === mode &&
                      styles.selectedText,
                  ]}
                >
                  {t.createRoom[mode]}
                </Text>
              </Pressable>
            )
          )}
        </View>
      </View>

      <AppButton
        title={
          loading
            ? t.network.loading
            : t.createRoom.create
        }
        onPress={handleCreateRoom}
        disabled={loading}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 10,
  },

  label: {
    color: Colors.textSecondary,
    fontSize: 15,
    fontWeight: '600',
  },

  counter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 10,
  },

  counterButton: {
    backgroundColor: Colors.surfaceLight,
    width: 48,
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },

  counterSymbol: {
    color: Colors.gold,
    fontSize: 28,
  },

  counterValue: {
    color: Colors.text,
    fontSize: 26,
    fontWeight: 'bold',
  },

  options: {
    flexDirection: 'row',
    gap: 10,
  },

  option: {
    flex: 1,
    padding: 16,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },

  selectedOption: {
    borderColor: Colors.gold,
    backgroundColor: Colors.surfaceLight,
  },

  optionText: {
    color: Colors.textSecondary,
    fontWeight: '600',
  },

  selectedText: {
    color: Colors.gold,
  },

  disabledButton: {
    opacity: 0.4,
  },
});