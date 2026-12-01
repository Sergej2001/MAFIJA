import { useEffect, useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

import { router } from 'expo-router';

import { Colors } from '../../constants/colors';
import { AppButton } from '../ui/AppButton';

import { useRoom } from '../../stores/RoomContext';
import { useLanguage } from '../../i18n/LanguageContext';

import { gameTranslations } from '../../i18n/gameTranslations';
import { dayTranslations } from '../../i18n/dayTranslations';

import { dayService } from '../../services/dayService';
import { getDayApiErrorMessage } from '../../services/dayApiError';

import type {
  GameResult,
  Winner,
} from '../../types/day';

interface Props {
  compact?: boolean;
  roomCode: string;
  gameId: string;
  sessionToken: string;
}

export default function GameOverView({
  compact = false,
  roomCode,
  gameId,
  sessionToken,
}: Props) {
  const { session, clearSession, refreshVersion } = useRoom();
  const { language } = useLanguage();

  const d = dayTranslations[language];

  const [result, setResult] =
    useState<GameResult | null>(null);

  const [error, setError] =
    useState<unknown>(null);

  const [refreshKey, setRefreshKey] =
    useState(0);

  useEffect(() => {
    let active = true;

    async function loadResult() {
      try {
        const data =
          await dayService.getGameResult(
            roomCode,
            sessionToken
          );

        if (!active || data.gameId !== gameId) return;

        setResult(data);
        setError(null);
      } catch (error) {
        if (active) {
          setError(error);
        }
      }
    }

    void loadResult();

    return () => {
      active = false;
    };
  }, [roomCode, sessionToken, gameId, refreshKey, refreshVersion]);

  const winnerInfo: Record<
    Winner,
    {
      title: string;
      description: string;
      icon: string;
      color: string;
    }
  > = {
    MAFIA: {
      title: d.mafiaWins,
      description: d.mafiaWinsDescription,
      icon: '🔫',
      color: Colors.mafia,
    },

    TOWN: {
      title: d.townWins,
      description: d.townWinsDescription,
      icon: '🛡️',
      color: Colors.success,
    },

    JESTER: {
      title: d.jesterWins,
      description: d.jesterWinsDescription,
      icon: '🃏',
      color: Colors.neutral,
    },

    SERIAL_KILLER: {
      title: d.serialKillerWins,
      description: d.serialKillerWinsDescription,
      icon: '🗡️',
      color: Colors.neutral,
    },

    EXECUTIONER: {
      title: d.executionerWins,
      description: d.executionerWinsDescription,
      icon: '⚔️',
      color: Colors.neutral,
    },

    DRAW: {
      title: d.draw,
      description: d.drawDescription,
      icon: '⚖️',
      color: Colors.textSecondary,
    },
  };

  const info =
    result ? winnerInfo[result.winner] : null;

  const hasWon =
    result?.winners.some(
      player => player.id === session?.playerId
    ) ?? false;

  function goToMainMenu() {
    clearSession(sessionToken);
    router.replace('/');
  }

  return (
    <View style={styles.container}>

      {!compact && <Text style={styles.title}>{d.gameOver.toUpperCase()}</Text>}

      {error != null && (
        <View style={styles.card}>
          <Text style={styles.error}>
            {getDayApiErrorMessage(error, d)}
          </Text>

          <AppButton
            title={d.retry}
            variant="text"
            onPress={() => {
              setRefreshKey(
                previous => previous + 1
              );
            }}
          />
        </View>
      )}

      {!result || !info ? (
        <ActivityIndicator
          size="large"
          color={Colors.gold}
        />
      ) : (
        <>
          {!compact && (
          <View
            style={[
              styles.winnerCard,
              { borderColor: info.color },
            ]}
          >
            <Text style={styles.icon}>
              {info.icon}
            </Text>

            <Text
              style={[
                styles.winnerTitle,
                { color: info.color },
              ]}
            >
              {info.title}
            </Text>

            <Text style={styles.description}>
              {info.description}
            </Text>
          </View>

          )}

          {result.winner !== 'DRAW' && (
            <View style={styles.card}>
              <Text
                style={[
                  styles.personalResult,
                  {
                    color: hasWon
                      ? Colors.success
                      : Colors.error,
                  },
                ]}
              >
                {hasWon ? '🏆' : '💔'}{' '}
                {hasWon ? d.youWon : d.youLost}
              </Text>
            </View>
          )}

          {result.winners.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.heading}>
                {d.winners}
              </Text>

              {result.winners.map(player => (
                <View
                  key={player.id}
                  style={styles.playerRow}
                >
                  <Text style={styles.medal}>🏅</Text>

                  <Text style={styles.playerName}>
                    {player.nickname}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {result.playerRoles?.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.heading}>{d.playerRoles}</Text>
              {result.playerRoles.map(player => {
                const roles = gameTranslations[language].roles;
                return (
                  <View key={player.id}>
                    <Text style={styles.playerName}>{player.nickname}</Text>
                    <Text style={styles.description}>{d.initialRole} · {roles[player.initialRole].name}</Text>
                    <Text style={styles.description}>{d.finalRole} · {roles[player.finalRole].name}</Text>
                  </View>
                );
              })}
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.description}>
              {d.roundsPlayed}
            </Text>

            <Text style={styles.roundCount}>
              {result.round}
            </Text>
          </View>
        </>
      )}

      <AppButton
        title={d.mainMenu}
        onPress={goToMainMenu}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 20,
  },

  title: {
    color: Colors.gold,
    fontSize: 30,
    fontWeight: '900',
    textAlign: 'center',
  },

  winnerCard: {
    borderWidth: 2,
    backgroundColor: Colors.surface,
    borderRadius: 25,
    padding: 26,
    gap: 20,
    alignItems: 'center',
  },

  icon: {
    fontSize: 90,
  },

  winnerTitle: {
    fontSize: 30,
    fontWeight: '900',
    textAlign: 'center',
  },

  description: {
    color: Colors.textSecondary,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },

  card: {
    backgroundColor: Colors.surface,
    padding: 20,
    borderRadius: 18,
    gap: 14,
  },

  personalResult: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },

  heading: {
    color: Colors.gold,
    fontSize: 21,
    fontWeight: '800',
    textAlign: 'center',
  },

  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceLight,
    padding: 12,
    gap: 12,
    borderRadius: 12,
  },

  medal: {
    fontSize: 25,
  },

  playerName: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700',
  },

  roundCount: {
    color: Colors.gold,
    fontSize: 35,
    fontWeight: '900',
    textAlign: 'center',
  },

  error: {
    color: Colors.error,
    textAlign: 'center',
  },
});