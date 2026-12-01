import FollowOnTv from './FollowOnTv';
import { useAudio } from '../../audio/AudioProvider';
import { canShowSkip, phaseSeconds } from '../../services/phasePresentation';
import { useState } from 'react';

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

      {!controllerMode && <CaseDocument title={d.voting}>
        <EvidenceStamp label={`${d.day} ${round}`} />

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
              <CaseDocument><DocumentText>{d.votingDescription}</DocumentText></CaseDocument>

              <Text style={styles.sectionTitle}>
                {d.choosePlayer}
              </Text>

              <PlayerDossierGrid players={state.availableTargets.map(player => ({
                id: player.id, name: player.nickname, language, status: 'active',
                selection: selection?.type === 'PLAYER' && selection.targetId === player.id ? 'selected' : 'available',
                interactionDisabled: submitting,
                onPress: () => {
                  feedback('selectPlayer');
                  setSelection({ type: 'PLAYER', targetId: player.id });
                },
              }))} />
              {showSkip && <InvestigationButton label={d.skip}
                selected={selection?.type === 'SKIP'} icon={selection?.type === 'SKIP' ? '✓' : undefined}
                variant={selection?.type === 'SKIP' ? 'primary' : 'paper'} disabled={submitting}
                onPress={() => { feedback('selectPlayer'); setSelection({ type: 'SKIP' }); }} />}

              <InvestigationButton
                label={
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

              <ActivityIndicator color={investigation.color.accent} />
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

  heading: {
    color: investigation.color.ink,
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
  },

  description: {
    color: investigation.color.secondary,
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
  },

  sectionTitle: {
    color: investigation.color.light,
    fontSize: 19,
    fontWeight: '700',
  },

  card: {
    backgroundColor: investigation.color.paper,
    borderRadius: investigation.border.corner,
    padding: 20,
    gap: 12,
    alignItems: 'center',
  },

  successIcon: {
    color: investigation.color.active,
    fontSize: 70,
    fontWeight: '900',
  },

  success: {
    color: investigation.color.active,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },

  warning: {
    color: investigation.color.accent,
    fontSize: 15,
    textAlign: 'center',
  },

  error: {
    color: investigation.color.destructive,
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
    backgroundColor: investigation.color.paperLight,
    borderRadius: 10,
    overflow: 'hidden',
  },

  fill: {
    height: '100%',
    backgroundColor: investigation.color.active,
    borderRadius: 10,
  },
});