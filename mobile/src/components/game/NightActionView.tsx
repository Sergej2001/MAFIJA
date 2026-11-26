import { useState } from 'react';

import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

import { Colors } from '../../constants/colors';
import { AppButton } from '../ui/AppButton';
import { useRoom } from '../../stores/RoomContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { nightTranslations } from '../../i18n/nightTranslations';
import { useNightAction } from '../../hooks/useNightAction';
import { getApiErrorMessage } from '../../services/apiError';

interface Props {
  roomCode: string;
  sessionToken: string;
  round: number;
}

export default function NightActionView({
  roomCode,
  sessionToken,
  round,
}: Props) {

  const { session } = useRoom();

  const { language, t } = useLanguage();

  const n = nightTranslations[language];

  const {
    state,
    error,
    submitting,
    remainingSeconds,
    submit,
    refresh,
  } = useNightAction(
    roomCode,
    sessionToken
  );

  const actionType = state?.actionType;

  const votingRound = state?.mafiaVotingRound;

  const gameRound = state?.round;

  const serverSelection = state?.selectedTargetId;

  const selectionKey = [
    gameRound,
    actionType,
    votingRound,
    state?.deadline,
    serverSelection,
  ].join(':');

  const [selection, setSelection] = useState<{
    key: string;
    targetId: string | null;
  } | null>(null);

  const selectedTargetId =
    selection?.key === selectionKey
      ? selection.targetId
      : serverSelection ?? null;

  function setSelectedTargetId(targetId: string) {

    setSelection({
      key: selectionKey,
      targetId,
    });
  }

  const actionInfo =
    actionType
      ? n.actions[actionType]
      : null;

  const isMafiaVote =
    actionType === 'MAFIA_KILL';

  const selectedTargetAvailable =
    state?.availableTargets.some(
      target =>
        target.id === selectedTargetId
    ) ?? false;

  const formattedTime =
    `00:${String(
      remainingSeconds
    ).padStart(2, '0')}`;

  const canSubmit =
    state?.canAct &&
    selectedTargetAvailable &&
    remainingSeconds > 0 &&
    !submitting &&
    error == null;

  return (

    <View style={styles.container}>

      <Text style={styles.title}>
        {n.night.toUpperCase()} {round}
      </Text>

      {error != null && (

        <View style={styles.errorCard}>

          <Text style={styles.error}>
            {getApiErrorMessage(
              error,
              t.network
            )}
          </Text>

          <AppButton
            title={n.retry}
            variant="text"
            onPress={refresh}
          />

        </View>
      )}

      {!state ? (

        <View style={styles.center}>

          <ActivityIndicator
            size="large"
            color={Colors.gold}
          />

          <Text style={styles.description}>
            {n.loading}
          </Text>

        </View>

      ) : !state.alive ? (

        <View style={styles.center}>

          <Text style={styles.largeIcon}>
            👻
          </Text>

          <Text style={styles.heading}>
            {n.eliminated}
          </Text>

          <Text style={styles.description}>
            {n.eliminatedDescription}
          </Text>

        </View>

      ) : state.canAct && actionInfo ? (

        <>

          <View style={styles.timerCard}>

            <Text
              style={[
                styles.timer,
                remainingSeconds <= 5 &&
                  styles.timerWarning,
              ]}
            >
              {formattedTime}
            </Text>

            <View style={styles.timerTrack}>

              <View
                style={[
                  styles.timerFill,
                  {
                    width:
                      `${Math.min(
                        100,
                        remainingSeconds / 30 * 100
                      )}%`,
                  },
                  remainingSeconds <= 5 &&
                    styles.timerFillWarning,
                ]}
              />

            </View>

          </View>

          <View style={styles.actionCard}>

            <Text style={styles.actionIcon}>
              {actionInfo.icon}
            </Text>

            <Text style={styles.heading}>
              {actionInfo.title}
            </Text>

            <Text style={styles.description}>
              {actionInfo.description}
            </Text>

          </View>

          {isMafiaVote && (

            <View style={styles.infoCard}>

              <Text style={styles.label}>
                {n.votingRound}: {votingRound}
              </Text>

              {(votingRound ?? 0) > 1 && (

                <Text style={styles.warning}>
                  {n.tie}
                </Text>

              )}

            </View>

          )}

          <Text style={styles.sectionTitle}>
            {n.choosePlayer}
          </Text>

          {state.availableTargets.map(target => {

            const selected =
              selectedTargetId === target.id;

            const voteCount =
              state.mafiaVoteCounts[target.id]
                ?? 0;

            return (

              <Pressable
                key={target.id}
                disabled={
                  submitting ||
                  remainingSeconds <= 0
                }
                onPress={() =>
                  setSelectedTargetId(
                    target.id
                  )
                }
                style={[
                  styles.playerCard,
                  selected &&
                    styles.selectedPlayer,
                ]}
              >

                <View style={styles.avatar}>

                  <Text style={styles.avatarText}>
                    {target.nickname
                      .charAt(0)
                      .toUpperCase()}
                  </Text>

                </View>

                <View style={styles.playerInfo}>

                  <Text style={styles.playerName}>

                    {target.nickname}

                    {target.id === session?.playerId
                      ? ` (${t.lobby.you})`
                      : ''}

                  </Text>

                  {isMafiaVote && (

                    <Text style={styles.label}>
                      {n.votes}: {voteCount}
                    </Text>

                  )}

                </View>

                <Text
                  style={[
                    styles.check,
                    selected &&
                      styles.selectedCheck,
                  ]}
                >
                  {selected ? '✓' : '○'}
                </Text>

              </Pressable>
            );
          })}

          {state.selectedTargetId && (

            <Text style={styles.warning}>
              {n.selected}:{' '}
              {state.availableTargets.find(
                target =>
                  target.id ===
                    state.selectedTargetId
              )?.nickname}
            </Text>

          )}

          {remainingSeconds === 0 && (

            <Text style={styles.warning}>
              {n.timeExpired}
            </Text>

          )}

          <AppButton
            title={
              submitting
                ? n.submitting
                : isMafiaVote &&
                    state.selectedTargetId
                  ? n.changeVote
                  : n.confirm
            }
            disabled={!canSubmit}
            onPress={() => {

              if (selectedTargetId) {

                void submit(
                  selectedTargetId
                );
              }
            }}
          />

        </>

      ) : (

        <View style={styles.center}>

          <Text style={styles.largeIcon}>
            🌙
          </Text>

          <Text style={styles.heading}>
            {n.citySleeps}
          </Text>

          <Text style={styles.description}>
            {n.waiting}
          </Text>

          <ActivityIndicator
            color={Colors.gold}
          />

        </View>

      )}

    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    gap: 20,
  },

  title: {
    fontSize: 30,
    fontWeight: '900',
    color: Colors.gold,
    textAlign: 'center',
  },

  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 24,
    paddingVertical: 60,
  },

  largeIcon: {
    fontSize: 100,
  },

  heading: {
    fontSize: 25,
    fontWeight: '800',
    color: Colors.text,
    textAlign: 'center',
  },

  description: {
    fontSize: 16,
    lineHeight: 24,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  timerCard: {
    backgroundColor: Colors.surface,
    padding: 20,
    borderRadius: 20,
    gap: 15,
  },

  timer: {
    fontSize: 48,
    fontWeight: '900',
    color: Colors.gold,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },

  timerWarning: {
    color: Colors.error,
  },

  timerTrack: {
    height: 10,
    backgroundColor: Colors.surfaceLight,
    borderRadius: 8,
    overflow: 'hidden',
  },

  timerFill: {
    height: '100%',
    backgroundColor: Colors.gold,
    borderRadius: 8,
  },

  timerFillWarning: {
    backgroundColor: Colors.error,
  },

  actionCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    gap: 14,
  },

  actionIcon: {
    fontSize: 55,
  },

  infoCard: {
    padding: 14,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    gap: 10,
  },

  label: {
    color: Colors.textSecondary,
    fontSize: 14,
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
  },

  playerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: 14,
    gap: 12,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: Colors.border,
  },

  selectedPlayer: {
    borderColor: Colors.gold,
  },

  avatar: {
    width: 45,
    height: 45,
    borderRadius: 23,
    backgroundColor: Colors.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },

  avatarText: {
    fontSize: 20,
    color: Colors.gold,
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

  check: {
    fontSize: 24,
    color: Colors.textSecondary,
  },

  selectedCheck: {
    color: Colors.gold,
  },

  warning: {
    color: Colors.gold,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },

  errorCard: {
    backgroundColor: Colors.surface,
    padding: 14,
    borderRadius: 14,
  },

  error: {
    color: Colors.error,
    textAlign: 'center',
    fontSize: 14,
  },
});