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

import { investigation } from '../investigation/theme';
import { InvestigationButton } from '../investigation/controls';
import { CaseDocument, DocumentText, EvidenceStamp } from '../investigation/surfaces';
import { PlayerDossierGrid } from '../investigation/dossiers';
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

      {!controllerMode && <CaseDocument title={d.discussion}>
        <EvidenceStamp label={`${d.day} ${round}`} />
        <DocumentText>{d.discussionDescription}</DocumentText>
      </CaseDocument>}
      {error != null && (
        <View style={styles.card}>
          <Text style={styles.error}>
            {getDayApiErrorMessage(error, d)}
          </Text>

          <InvestigationButton
            label={d.retry}
            variant="paper"
            onPress={refresh}
          />
        </View>
      )}

      {!state ? (
        <ActivityIndicator
          size="large"
          color={investigation.color.accent}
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
                {d.eliminated}
              </Text>

              <Text style={styles.description}>
                {d.eliminatedDescription}
              </Text>
            </View>
          )}

          {state.silenced && (
            <View style={styles.silencedCard}>

              <Text style={styles.warning}>
                {d.youAreSilenced}
              </Text>
            </View>
          )}

          {controllerMode && !hasSkipControl && <FollowOnTv />}

          {hasSkipControl && (
              <View style={styles.skipCard}>

                <Text style={styles.skipTitle}>
                  {skipText.title}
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

                    <InvestigationButton
                      label={
                        submitting
                          ? skipText.submitting
                          : state.votedToSkipDiscussion
                            ? skipText.withdraw
                            : skipText.vote
                      }
                      variant={
                        state.votedToSkipDiscussion
                          ? 'paper'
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
            <CaseDocument><DocumentText>{d.discussionFinished}</DocumentText></CaseDocument>
          ) : null}
        </>
      )}

      {!controllerMode && (<>
      <Text style={styles.sectionTitle}>
        {d.alivePlayers} ({alivePlayers.length})
      </Text>

      <PlayerDossierGrid players={alivePlayers.map(player => ({
        id: player.id, name: player.nickname, language, status: player.departed ? 'departed' : 'active',
        selfLabel: player.id === session?.playerId ? t.lobby.you : undefined,
        detail: player.id === silencedPlayerId || (player.id === session?.playerId && state?.silenced)
          ? d.silenced : undefined,
      }))} />
      {eliminatedPlayers.length > 0 && <>
        <Text style={styles.sectionTitle}>{d.eliminatedPlayers} ({eliminatedPlayers.length})</Text>
        <PlayerDossierGrid players={eliminatedPlayers.map(player => ({
          id: player.id, name: player.nickname, language, status: 'eliminated',
        }))} />
      </>}
      </>)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 16,
  },

  heading: {
    color: investigation.color.ink,
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
  },

  description: {
    color: investigation.color.secondary,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },

  card: {
    backgroundColor: investigation.color.paper,
    borderRadius: investigation.border.corner,
    padding: 18,
    gap: 12,
  },

  silencedCard: {
    backgroundColor: investigation.color.paper,
    borderRadius: investigation.border.corner,
    borderWidth: 2,
    borderColor: investigation.color.accent,
    padding: 18,
    gap: 12,
  },

  skipCard: {
    backgroundColor: investigation.color.paper,
    borderRadius: investigation.border.corner,
    borderWidth: 1,
    borderColor: investigation.color.edge,
    padding: 18,
    gap: 12,
  },

  skipTitle: {
    color: investigation.color.ink,
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },

  skipDescription: {
    color: investigation.color.secondary,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },

  skipCounter: {
    color: investigation.color.accent,
    fontSize: 32,
    fontWeight: '900',
    textAlign: 'center',
  },

  skipLabel: {
    color: investigation.color.secondary,
    fontSize: 14,
    textAlign: 'center',
    marginTop: -8,
  },

  progressTrack: {
    height: 10,
    backgroundColor: investigation.color.paperLight,
    borderRadius: 5,
    overflow: 'hidden',
  },

  progressFill: {
    height: '100%',
    backgroundColor: investigation.color.active,
    borderRadius: 5,
  },

  successText: {
    color: investigation.color.active,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },

  transitioning: {
    color: investigation.color.light,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },

  sectionTitle: {
    color: investigation.color.light,
    fontSize: 19,
    fontWeight: '700',
    marginTop: 8,
  },

  warning: {
    color: investigation.color.accent,
    fontSize: 14,
    lineHeight: 22,
  },

  error: {
    color: investigation.color.destructive,
    textAlign: 'center',
  },
});