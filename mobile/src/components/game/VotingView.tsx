import FollowOnTv from './FollowOnTv';
import { useAudio } from '../../audio/AudioProvider';
import { canShowSkip, phaseSeconds } from '../../services/phasePresentation';
import { useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
} from 'react-native';

import { Colors } from '../../constants/colors';
import { AppButton } from '../ui/AppButton';
import DayTimer from './DayTimer';

import { useRoom } from '../../stores/RoomContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useDayAction } from '../../hooks/useDayAction';

import { dayTranslations } from '../../i18n/dayTranslations';
import { getDayApiErrorMessage } from '../../services/dayApiError';

interface Props {
  controllerMode?: boolean;
  roomCode: string;
  gameId: string;
  sessionToken: string;
  round: number;
}

type Selection =
  | { type: 'PLAYER'; targetId: string }
  | { type: 'SKIP' }
  | null;

export default function VotingView({
  controllerMode = false,
  roomCode,
  gameId,
  sessionToken,
  round,
}: Props) {
  const { session } = useRoom();
  const { feedback } = useAudio();
  const { language } = useLanguage();

  const d = dayTranslations[language];

  const {
    state,
    error,
    submitting,
    remainingSeconds,
    submitVote,
    refresh,
  } = useDayAction(roomCode, sessionToken, gameId);

  const [selection, setSelection] =
    useState<Selection>(null);

  const showSkip = canShowSkip(state, 'elimination');

  const isValidSelection =
    (showSkip && selection?.type === 'SKIP') ||
    (
      selection?.type === 'PLAYER' &&
      state?.availableTargets.some(
        player => player.id === selection.targetId
      )
    );

  const canSubmit =
    state?.canVote &&
    state.phase === 'VOTING' &&
    remainingSeconds > 0 &&
    !submitting &&
    error == null &&
    isValidSelection;

  const votedPlayer =
    session?.room.players.find(
      player =>
        player.id === state?.selectedTargetId
    );

  async function confirmVote() {
    if (!canSubmit || !selection) return;

    const targetId =
      selection.type === 'SKIP'
        ? null
        : selection.targetId;

    if (await submitVote(targetId)) feedback('voteConfirmed');
  }

  const progress =
    state && state.eligibleVoterCount > 0
      ? Math.min(
          100,
          (
            state.votedPlayerCount /
            state.eligibleVoterCount
          ) * 100
        )
      : 0;

  return (
    <View style={styles.container}>

      {!controllerMode && (<>
      <Text style={styles.title}>
        {d.day.toUpperCase()} {round}
      </Text>

      <Text style={styles.icon}>🗳️</Text>

      <Text style={styles.heading}>
        {d.voting}
      </Text>

      </>)}
      {error != null && (
        <View style={styles.card}>
          <Text style={styles.error}>
            {getDayApiErrorMessage(error, d)}
          </Text>

          <AppButton
            title={d.retry}
            variant="text"
            onPress={refresh}
          />
        </View>
      )}

      {!state ? (
        <ActivityIndicator
          size="large"
          color={Colors.gold}
        />
      ) : (
        <>
      {(!controllerMode || (state.canVote && !state.voted && remainingSeconds > 0)) && (<>
          <DayTimer
            compact={controllerMode}
            label={controllerMode ? (d.voting) : d.remainingTime}
            remainingSeconds={
              state.phase === 'VOTING'
                ? remainingSeconds
                : 0
            }
            totalSeconds={phaseSeconds(session?.room, gameId, 'VOTING')}
          />

      </>)}
          {controllerMode && (!state.canVote || state.voted || remainingSeconds <= 0) && <FollowOnTv />}

          {!state.alive ? (
            <View style={styles.card}>
              <Text style={styles.icon}>👻</Text>

              <Text style={styles.heading}>
                {d.eliminated}
              </Text>

              <Text style={styles.description}>
                {d.eliminatedDescription}
              </Text>
            </View>
          ) : state.voted ? (
            <View style={styles.card}>
              <Text style={styles.successIcon}>
                ✓
              </Text>

              <Text style={styles.heading}>
                {d.voteSubmitted}
              </Text>

              {state.skipped ? (
                <Text style={styles.success}>
                  {d.skippedVote}
                </Text>
              ) : votedPlayer ? (
                <Text style={styles.success}>
                  {d.votedFor}: {votedPlayer.nickname}
                </Text>
              ) : null}

              <Text style={styles.description}>
                {d.voteSubmittedDescription}
              </Text>
            </View>
          ) : state.canVote &&
                remainingSeconds > 0 ? (
            <>
              <Text style={styles.description}>
                {d.votingDescription}
              </Text>

              <Text style={styles.sectionTitle}>
                {d.choosePlayer}
              </Text>

              {state.availableTargets.map(player => {
                const selected =
                  selection?.type === 'PLAYER' &&
                  selection.targetId === player.id;

                return (
                  <Pressable
                    key={player.id}
                    disabled={submitting}
                    onPress={() => {
                      feedback('selectPlayer');
                      setSelection({
                        type: 'PLAYER',
                        targetId: player.id,
                      });
                    }}
                    style={[
                      styles.playerCard,
                      selected && styles.selected,
                    ]}
                  >
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>
                        {player.nickname.charAt(0).toUpperCase()}
                      </Text>
                    </View>

                    <Text style={styles.playerName}>
                      {player.nickname}
                    </Text>

                    <Text
                      style={[
                        styles.check,
                        selected && styles.selectedCheck,
                      ]}
                    >
                      {selected ? '✓' : '○'}
                    </Text>
                  </Pressable>
                );
              })}

              {showSkip && (
                <Pressable
                  disabled={submitting}
                  onPress={() => {
                    feedback('selectPlayer');
                    setSelection({ type: 'SKIP' });
                  }}
                  style={[
                    styles.playerCard,
                    selection?.type === 'SKIP' &&
                      styles.selected,
                  ]}
                >
                  <Text style={styles.skipIcon}>
                    ⏭️
                  </Text>

                  <Text style={styles.playerName}>
                    {d.skip}
                  </Text>

                  <Text
                    style={[
                      styles.check,
                      selection?.type === 'SKIP' &&
                        styles.selectedCheck,
                    ]}
                  >
                    {selection?.type === 'SKIP'
                      ? '✓'
                      : '○'}
                  </Text>
                </Pressable>
              )}

              <AppButton
                title={
                  submitting
                    ? d.submittingVote
                    : d.confirmVote
                }
                disabled={!canSubmit}
                onPress={() => {
                  void confirmVote();
                }}
              />
            </>
          ) : (
            <View style={styles.card}>
              <Text style={styles.warning}>
                {d.timeExpired}
              </Text>

              <ActivityIndicator color={Colors.gold} />
            </View>
          )}

      {!controllerMode && (<>
          <View style={styles.card}>
            <View style={styles.progressHeader}>
              <Text style={styles.description}>
                {d.votedPlayers}
              </Text>

              <Text style={styles.success}>
                {state.votedPlayerCount}/
                {state.eligibleVoterCount}
              </Text>
            </View>

            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  { width: `${progress}%` },
                ]}
              />
            </View>
          </View>
      </>)}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 16,
  },

  title: {
    color: Colors.gold,
    fontSize: 30,
    fontWeight: '900',
    textAlign: 'center',
  },

  icon: {
    fontSize: 55,
    textAlign: 'center',
  },

  heading: {
    color: Colors.text,
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
  },

  description: {
    color: Colors.textSecondary,
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
  },

  sectionTitle: {
    color: Colors.text,
    fontSize: 19,
    fontWeight: '700',
  },

  card: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 20,
    gap: 12,
    alignItems: 'center',
  },

  playerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: Colors.border,
    padding: 14,
    gap: 12,
  },

  selected: {
    borderColor: Colors.gold,
    backgroundColor: Colors.surfaceLight,
  },

  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },

  avatarText: {
    color: Colors.gold,
    fontSize: 20,
    fontWeight: '800',
  },

  playerName: {
    flex: 1,
    color: Colors.text,
    fontSize: 17,
    fontWeight: '700',
  },

  check: {
    color: Colors.textSecondary,
    fontSize: 24,
  },

  selectedCheck: {
    color: Colors.gold,
  },

  skipIcon: {
    fontSize: 30,
  },

  successIcon: {
    color: Colors.success,
    fontSize: 70,
    fontWeight: '900',
  },

  success: {
    color: Colors.success,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },

  warning: {
    color: Colors.gold,
    fontSize: 15,
    textAlign: 'center',
  },

  error: {
    color: Colors.error,
    textAlign: 'center',
  },

  progressHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },

  track: {
    width: '100%',
    height: 10,
    backgroundColor: Colors.surfaceLight,
    borderRadius: 10,
    overflow: 'hidden',
  },

  fill: {
    height: '100%',
    backgroundColor: Colors.success,
    borderRadius: 10,
  },
});