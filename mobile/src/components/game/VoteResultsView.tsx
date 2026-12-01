import FollowOnTv from './FollowOnTv';
import { eliminatedPlayerLabel } from '../../services/phasePresentation';
import { gameTranslations } from '../../i18n/gameTranslations';
import { useRoom } from '../../stores/RoomContext';
import { useEffect, useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

import { Colors } from '../../constants/colors';
import { AppButton } from '../ui/AppButton';
import DayTimer from './DayTimer';

import { useLanguage } from '../../i18n/LanguageContext';
import { useDayAction } from '../../hooks/useDayAction';

import { dayTranslations } from '../../i18n/dayTranslations';

import { dayService } from '../../services/dayService';
import { getDayApiErrorMessage } from '../../services/dayApiError';

import type { VoteResult } from '../../types/day';

interface Props {
  controllerMode?: boolean;
  roomCode: string;
  gameId: string;
  sessionToken: string;
  round: number;
}

export default function VoteResultsView({
  controllerMode = false,
  roomCode,
  gameId,
  sessionToken,
  round,
}: Props) {
  const { refreshVersion } = useRoom();
  const { language } = useLanguage();

  const d = dayTranslations[language];

  const {
    state,
    error,
    remainingSeconds,
    refresh,
  } = useDayAction(roomCode, sessionToken, gameId);

  const [result, setResult] =
    useState<VoteResult | null>(null);

  const [resultError, setResultError] =
    useState<unknown>(null);

  const [refreshKey, setRefreshKey] =
    useState(0);

  useEffect(() => {
    let active = true;

    async function loadResult() {
      try {
        const data =
          await dayService.getVoteResult(
            roomCode,
            sessionToken
          );

        if (!active || data.gameId !== gameId || data.round !== round) return;

        setResult(data);
        setResultError(null);
      } catch (error) {
        if (active) {
          setResultError(error);
        }
      }
    }

    void loadResult();

    return () => {
      active = false;
    };
  }, [roomCode, sessionToken, gameId, round, refreshKey, refreshVersion]);

  function retry() {
    setRefreshKey(previous => previous + 1);
    refresh();
  }

  const requestError = error ?? resultError;

  const maxVotes = Math.max(
    1,
    result?.skipVotes ?? 0,
    ...(result?.candidates.map(
      candidate => candidate.votes
    ) ?? [])
  );

  function getOutcomeDescription() {
    switch (result?.outcome) {
      case 'TIE':
        return d.tie;

      case 'SKIPPED':
        return d.skipped;

      case 'NO_VOTES':
        return d.noVotes;

      default:
        return '';
    }
  }

  if (controllerMode) return <FollowOnTv />;

  return (
    <View style={styles.container}>

      <Text style={styles.title}>
        {d.day.toUpperCase()} {round}
      </Text>

      <Text style={styles.heading}>
        {d.voteResults}
      </Text>

      {requestError != null && (
        <View style={styles.card}>
          <Text style={styles.error}>
            {getDayApiErrorMessage(requestError, d)}
          </Text>

          <AppButton
            title={d.retry}
            variant="text"
            onPress={retry}
          />
        </View>
      )}

      {!result ? (
        <ActivityIndicator
          size="large"
          color={Colors.gold}
        />
      ) : (
        <>
          <View style={styles.card}>
            {result.eliminatedPlayer ? (
              <>
                <Text style={styles.icon}>💀</Text>

                <Text style={styles.eliminated}>
                  {eliminatedPlayerLabel(result.eliminatedPlayer, role => gameTranslations[language].roles[role].name)}
                </Text>

                <Text style={styles.heading}>
                  {d.playerEliminated}
                </Text>

                <Text style={styles.description}>
                  {d.roleRemainsSecret}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.icon}>⚖️</Text>

                <Text style={styles.success}>
                  {d.noElimination}
                </Text>

                <Text style={styles.description}>
                  {getOutcomeDescription()}
                </Text>
              </>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              {d.votes}
            </Text>

            {result.candidates.map(candidate => {
              const eliminated =
                candidate.playerId ===
                result.eliminatedPlayer?.id;

              return (
                <View
                  key={candidate.playerId}
                  style={styles.resultRow}
                >
                  <View style={styles.resultHeader}>
                    <Text style={styles.playerName}>
                      {candidate.nickname}
                    </Text>

                    <Text style={styles.voteCount}>
                      {candidate.votes}
                    </Text>
                  </View>

                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        {
                          width:
                            `${candidate.votes / maxVotes * 100}%`,
                        },
                        eliminated &&
                          styles.eliminatedFill,
                      ]}
                    />
                  </View>
                </View>
              );
            })}

            <View style={styles.resultRow}>
              <View style={styles.resultHeader}>
                <Text style={styles.playerName}>
                  {d.skipVotes}
                </Text>

                <Text style={styles.voteCount}>
                  {result.skipVotes}
                </Text>
              </View>

              <View style={styles.track}>
                <View
                  style={[
                    styles.skipFill,
                    {
                      width:
                        `${result.skipVotes / maxVotes * 100}%`,
                    },
                  ]}
                />
              </View>
            </View>

            <Text style={styles.description}>
              {d.votedPlayers}:{' '}
              {result.submittedVotes}/
              {result.totalVoters}
            </Text>
          </View>

          {state?.phase === 'VOTE_RESULTS' && (
            <DayTimer
              label={d.nextPhase}
              remainingSeconds={remainingSeconds}
              totalSeconds={10}
            />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 18,
  },

  title: {
    color: Colors.gold,
    fontSize: 30,
    fontWeight: '900',
    textAlign: 'center',
  },

  heading: {
    color: Colors.text,
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
  },

  card: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 20,
    gap: 16,
  },

  icon: {
    fontSize: 65,
    textAlign: 'center',
  },

  eliminated: {
    color: Colors.error,
    fontSize: 30,
    fontWeight: '900',
    textAlign: 'center',
  },

  description: {
    color: Colors.textSecondary,
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
  },

  success: {
    color: Colors.success,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },

  sectionTitle: {
    color: Colors.gold,
    fontSize: 20,
    fontWeight: '800',
  },

  resultRow: {
    gap: 8,
  },

  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },

  playerName: {
    flex: 1,
    color: Colors.text,
    fontSize: 16,
    fontWeight: '600',
  },

  voteCount: {
    color: Colors.gold,
    fontSize: 18,
    fontWeight: '800',
  },

  track: {
    width: '100%',
    height: 12,
    backgroundColor: Colors.surfaceLight,
    borderRadius: 10,
    overflow: 'hidden',
  },

  fill: {
    height: '100%',
    backgroundColor: Colors.civilian,
    borderRadius: 10,
  },

  eliminatedFill: {
    backgroundColor: Colors.error,
  },

  skipFill: {
    height: '100%',
    backgroundColor: Colors.textSecondary,
    borderRadius: 10,
  },

  error: {
    color: Colors.error,
    textAlign: 'center',
  },
});