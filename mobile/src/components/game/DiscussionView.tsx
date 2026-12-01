import FollowOnTv from './FollowOnTv';
import { useAudio } from '../../audio/AudioProvider';
import { canShowSkip, phaseSeconds } from '../../services/phasePresentation';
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

import { useRoom } from '../../stores/RoomContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useDayAction } from '../../hooks/useDayAction';

import { dayTranslations } from '../../i18n/dayTranslations';
import { getDayApiErrorMessage } from '../../services/dayApiError';
import { roomService } from '../../services/roomService';

interface Props {
  controllerMode?: boolean;
  roomCode: string;
  gameId: string;
  sessionToken: string;
  round: number;
}

export default function DiscussionView({
  controllerMode = false,
  roomCode,
  gameId,
  sessionToken,
  round,
}: Props) {
  const { session, refreshVersion } = useRoom();
  const { feedback } = useAudio();
  const { language, t } = useLanguage();

  const d = dayTranslations[language];

  const skipText = language === 'sr'
    ? {
        title: 'Preskakanje diskusije',
        description:
          'Glasanje počinje kada više od polovine živih igrača potvrdi.',
        vote: 'Preskoči diskusiju',
        withdraw: 'Poništi glas',
        voted: 'Glasao si za prekid diskusije.',
        votes: 'potrebnih glasova',
        submitting: 'Slanje glasa...',
        transitioning: 'Glasanje počinje...',
      }
    : {
        title: 'Skip discussion',
        description:
          'Voting begins when more than half of the alive players agree.',
        vote: 'Skip discussion',
        withdraw: 'Withdraw vote',
        voted: 'You voted to skip the discussion.',
        votes: 'required votes',
        submitting: 'Submitting vote...',
        transitioning: 'Voting is starting...',
      };

  const {
    state,
    error,
    submitting,
    remainingSeconds,
    toggleDiscussionSkipVote,
    refresh,
  } = useDayAction(roomCode, sessionToken, gameId);

  const [silencedPlayerId, setSilencedPlayerId] =
    useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadSilencedPlayer() {
      try {
        const result =
          await roomService.getNightResult(
            roomCode,
            sessionToken
          );

        if (active && result.gameId === gameId && result.round === round) {
          setSilencedPlayerId(
            result.silencedPlayer?.id ?? null
          );
        }
      } catch {
        // The player's own silenced status
        // is also available through the day API.
      }
    }

    void loadSilencedPlayer();

    return () => {
      active = false;
    };
  }, [roomCode, sessionToken, gameId, round, refreshVersion]);

  const players = session?.room.players ?? [];

  const alivePlayers =
    players.filter(player => player.alive);

  const eliminatedPlayers =
    players.filter(player => !player.alive && !player.departed);

  const discussionDuration =
    phaseSeconds(session?.room, gameId, 'DISCUSSION');

  const skipVoteCount =
    state?.discussionSkipVoteCount ?? 0;

  const requiredSkipVotes =
    state?.requiredDiscussionSkipVotes ?? 0;

  const skipProgress =
    requiredSkipVotes > 0
      ? Math.min(
          100,
          Math.max(
            0,
            (skipVoteCount / requiredSkipVotes) * 100
          )
        )
      : 0;

  const discussionActive =
    state?.phase === 'DISCUSSION' &&
    state.round === round;

  const hasSkipControl = discussionActive && canShowSkip(state, 'discussion') &&
    remainingSeconds > 0 && requiredSkipVotes > 0;

  return (
    <View style={styles.container}>

      {!controllerMode && (<>
      <Text style={styles.title}>
        {d.day.toUpperCase()} {round}
      </Text>

      <Text style={styles.icon}>💬</Text>

      <Text style={styles.heading}>
        {d.discussion}
      </Text>

      <Text style={styles.description}>
        {d.discussionDescription}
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
      {(!controllerMode || hasSkipControl) && (<>
          <DayTimer
            compact={controllerMode}
            label={controllerMode ? (d.discussion) : d.remainingTime}
            remainingSeconds={
              discussionActive
                ? remainingSeconds
                : 0
            }
            totalSeconds={discussionDuration}
          />

      </>)}
          {!state.alive && (
            <View style={styles.card}>
              <Text style={styles.heading}>
                👻 {d.eliminated}
              </Text>

              <Text style={styles.description}>
                {d.eliminatedDescription}
              </Text>
            </View>
          )}

          {state.silenced && (
            <View style={styles.silencedCard}>
              <Text style={styles.icon}>🤫</Text>

              <Text style={styles.warning}>
                {d.youAreSilenced}
              </Text>
            </View>
          )}

          {controllerMode && !hasSkipControl && <FollowOnTv />}

          {hasSkipControl && (
              <View style={styles.skipCard}>

                <Text style={styles.skipTitle}>
                  ⏩ {skipText.title}
                </Text>

                <Text style={styles.skipDescription}>
                  {skipText.description}
                </Text>

                <Text style={styles.skipCounter}>
                  {skipVoteCount}/{requiredSkipVotes}
                </Text>

                <Text style={styles.skipLabel}>
                  {skipText.votes}
                </Text>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${skipProgress}%`,
                      },
                    ]}
                  />
                </View>

                {state.alive && (
                  <>
                    {state.votedToSkipDiscussion && (
                      <Text style={styles.successText}>
                        ✓ {skipText.voted}
                      </Text>
                    )}

                    <AppButton
                      title={
                        submitting
                          ? skipText.submitting
                          : state.votedToSkipDiscussion
                            ? skipText.withdraw
                            : skipText.vote
                      }
                      variant={
                        state.votedToSkipDiscussion
                          ? 'secondary'
                          : 'primary'
                      }
                      disabled={
                        submitting ||
                        !state.canVoteToSkipDiscussion
                      }
                      onPress={() => {
                        void toggleDiscussionSkipVote().then(accepted => { if (accepted) feedback('discussionVote'); });
                      }}
                    />
                  </>
                )}
              </View>
            )}

          {!discussionActive ? (
            <Text style={styles.transitioning}>
              {skipText.transitioning}
            </Text>
          ) : remainingSeconds === 0 ? (
            <Text style={styles.warning}>
              {d.discussionFinished}
            </Text>
          ) : null}
        </>
      )}

      {!controllerMode && (<>
      <Text style={styles.sectionTitle}>
        {d.alivePlayers} ({alivePlayers.length})
      </Text>

      {alivePlayers.map(player => {
        const isSilenced =
          player.id === silencedPlayerId ||
          (
            player.id === session?.playerId &&
            state?.silenced
          );

        return (
          <View
            key={player.id}
            style={styles.playerCard}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {player.nickname.charAt(0).toUpperCase()}
              </Text>
            </View>

            <View style={styles.playerInfo}>
              <Text style={styles.playerName}>
                {player.nickname}

                {player.id === session?.playerId
                  ? ` (${t.lobby.you})`
                  : ''}
              </Text>

              {isSilenced && (
                <Text style={styles.warning}>
                  🤫 {d.silenced}
                </Text>
              )}
            </View>

            <View style={styles.aliveDot} />
          </View>
        );
      })}

      {eliminatedPlayers.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>
            {d.eliminatedPlayers} ({eliminatedPlayers.length})
          </Text>

          {eliminatedPlayers.map(player => (
            <View
              key={player.id}
              style={[
                styles.playerCard,
                styles.deadPlayer,
              ]}
            >
              <Text style={styles.deadIcon}>💀</Text>

              <Text
                style={[
                  styles.playerName,
                  styles.deadName,
                ]}
              >
                {player.nickname}
              </Text>
            </View>
          ))}
        </>
      )}
      </>)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 16,
  },

  title: {
    fontSize: 30,
    fontWeight: '900',
    color: Colors.gold,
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
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },

  card: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 18,
    gap: 12,
  },

  silencedCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: Colors.gold,
    padding: 18,
    gap: 12,
  },

  skipCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 18,
    gap: 12,
  },

  skipTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },

  skipDescription: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },

  skipCounter: {
    color: Colors.gold,
    fontSize: 32,
    fontWeight: '900',
    textAlign: 'center',
  },

  skipLabel: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    marginTop: -8,
  },

  progressTrack: {
    height: 10,
    backgroundColor: Colors.surfaceLight,
    borderRadius: 5,
    overflow: 'hidden',
  },

  progressFill: {
    height: '100%',
    backgroundColor: Colors.success,
    borderRadius: 5,
  },

  successText: {
    color: Colors.success,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },

  transitioning: {
    color: Colors.gold,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },

  sectionTitle: {
    color: Colors.text,
    fontSize: 19,
    fontWeight: '700',
    marginTop: 8,
  },

  playerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },

  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },

  avatarText: {
    color: Colors.gold,
    fontSize: 20,
    fontWeight: '800',
  },

  playerInfo: {
    flex: 1,
    gap: 4,
  },

  playerName: {
    color: Colors.text,
    fontSize: 17,
    fontWeight: '700',
  },

  aliveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.success,
  },

  deadPlayer: {
    opacity: 0.55,
  },

  deadName: {
    textDecorationLine: 'line-through',
  },

  deadIcon: {
    fontSize: 25,
  },

  warning: {
    color: Colors.gold,
    fontSize: 14,
    lineHeight: 22,
  },

  error: {
    color: Colors.error,
    textAlign: 'center',
  },
});