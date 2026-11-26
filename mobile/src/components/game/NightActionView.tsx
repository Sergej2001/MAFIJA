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

import {
  parallelNightTranslations,
} from '../../i18n/parallelNightTranslations';

import {
  useParallelNight,
} from '../../hooks/useParallelNight';

import type {
  NightChoice,
} from '../../hooks/useParallelNight';

import {
  getApiErrorMessage,
} from '../../services/apiError';

import type {
  ParallelNightState,
  ParallelNightActionType,
} from '../../types/parallelNight';

import type {
  NightPlayer,
} from '../../types/night';

interface Props {
  roomCode: string;
  sessionToken: string;
  round: number;
}

interface ChoiceCardProps {
  label: string;
  title: string;
  description: string;
  targets: NightPlayer[];
  selectedId: string | null;
  disabled: boolean;
  noTargetsText: string;
  onSelect: (targetId: string) => void;
  votersByTarget?: Record<string, string[]>;
  votedLabel?: string;
}

function ChoiceCard({
  label,
  title,
  description,
  targets,
  selectedId,
  disabled,
  noTargetsText,
  onSelect,
  votersByTarget,
  votedLabel,
}: ChoiceCardProps) {

  return (
    <View style={styles.card}>

      <Text style={styles.label}>
        {label}
      </Text>

      <Text style={styles.cardTitle}>
        {title}
      </Text>

      <Text style={styles.description}>
        {description}
      </Text>

      {targets.length === 0 && (
        <Text style={styles.description}>
          {noTargetsText}
        </Text>
      )}

      {targets.map(target => {

        const selected =
          selectedId === target.id;

        const voters =
          votersByTarget?.[target.id] ?? [];

        return (
          <Pressable
            key={target.id}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{
              selected,
              disabled,
            }}
            onPress={() => onSelect(target.id)}
            style={[
              styles.playerCard,
              selected && styles.selectedPlayer,
            ]}
          >

            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {target.nickname.charAt(0).toUpperCase()}
              </Text>
            </View>

            <View style={styles.playerInfo}>

              <Text style={styles.playerName}>
                {target.nickname}
              </Text>

              {voters.length > 0 && (
                <Text style={styles.voters}>
                  {votedLabel}: {voters.join(', ')}
                </Text>
              )}

            </View>

            {voters.length > 0 && (
              <View style={styles.voteBadge}>
                <Text style={styles.voteBadgeText}>
                  {voters.length}
                </Text>
              </View>
            )}

            <Text
              style={[
                styles.selectionIcon,
                selected && styles.selectedIcon,
              ]}
            >
              {selected ? '✓' : '○'}
            </Text>

          </Pressable>
        );
      })}

    </View>
  );
}

interface NightChoicesProps {
  state: ParallelNightState;
  submitting: boolean;
  disabled: boolean;

  submitChoices: (
    choices: NightChoice[]
  ) => Promise<boolean>;
}

function NightChoices({
  state,
  submitting,
  disabled,
  submitChoices,
}: NightChoicesProps) {

  const { session } = useRoom();

  const { language } = useLanguage();

  const n =
    parallelNightTranslations[language];

  const [drafts, setDrafts] = useState<
    Partial<
      Record<ParallelNightActionType, string>
    >
  >({});

  const [decoySelection, setDecoySelection] =
    useState<string | null>(null);

  const [savedDecoy, setSavedDecoy] =
    useState<string | null>(null);

  const realActions = state.actions;

  const needsDecoy =
    realActions.length === 1;

  const players =
    session?.room.players ?? [];

  const decoyTargets = players

    .filter(player => player.alive)

    .filter(
      player =>
        player.id !== session?.playerId
    )

    .map(player => ({
      id: player.id,
      nickname: player.nickname,
    }));

  const isMafia = realActions.some(
    action =>
      action.actionType === 'MAFIA_KILL'
  );

  const mafiaVotes =
    state.mafiaVotes ?? {};

  const votersByTarget:
    Record<string, string[]> = {};

  if (isMafia) {

    for (const [voterId, targetId]
      of Object.entries(mafiaVotes)) {

      const voter = players.find(
        player => player.id === voterId
      );

      if (!voter) {
        continue;
      }

      const nickname =
        voterId === session?.playerId

          ? language === 'sr'
            ? 'Ti'
            : 'You'

          : voter.nickname;

      if (!votersByTarget[targetId]) {

        votersByTarget[targetId] = [];
      }

      votersByTarget[targetId].push(
        nickname
      );
    }
  }

  function selectedTarget(
    actionType: ParallelNightActionType
  ) {

    const action = realActions.find(
      item =>
        item.actionType === actionType
    );

    return (
      drafts[actionType] ??
      action?.selectedTargetId ??
      null
    );
  }

  const validRealChoices =
    realActions.length > 0 &&

    realActions.every(action => {

      const targetId =
        selectedTarget(action.actionType);

      return action.availableTargets.some(
        target => target.id === targetId
      );
    });

  const validDecoy =
    !needsDecoy ||

    decoyTargets.some(
      target =>
        target.id === decoySelection
    );

  const allChoicesSaved =
    validRealChoices &&

    validDecoy &&

    realActions.every(action =>

      action.selectedTargetId != null &&

      action.selectedTargetId ===
        selectedTarget(action.actionType)
    ) &&

    (
      !needsDecoy ||
      savedDecoy === decoySelection
    );

  const canSubmit =
    !disabled &&

    !submitting &&

    validRealChoices &&

    validDecoy &&

    !allChoicesSaved;

  async function confirmChoices() {

    if (!canSubmit) {
      return;
    }

    const choices: NightChoice[] =
      realActions.flatMap(action => {

        const targetId =
          selectedTarget(action.actionType);

        if (!targetId) {
          return [];
        }

        return [{
          actionType: action.actionType,
          targetId,
        }];
      });

    const success =
      await submitChoices(choices);

    if (success) {

      setSavedDecoy(decoySelection);
    }
  }

  return (
    <View style={styles.container}>

      {realActions.map((action, index) => {

        const info =
          n.actions[action.actionType];

        const showMafiaVotes =
          action.actionType === 'MAFIA_KILL';

        return (
          <View
            key={action.actionType}
            style={styles.container}
          >

            <ChoiceCard

              label={
                index === 0
                  ? n.firstChoice
                  : n.secondChoice
              }

              title={info.title}

              description={info.description}

              targets={action.availableTargets}

              selectedId={
                selectedTarget(action.actionType)
              }

              disabled={disabled || submitting}

              noTargetsText={n.noTargets}

              votersByTarget={
                showMafiaVotes
                  ? votersByTarget
                  : undefined
              }

              votedLabel={
                language === 'sr'
                  ? 'Glasovi'
                  : 'Voted by'
              }

              onSelect={targetId => {

                setDrafts(previous => ({
                  ...previous,
                  [action.actionType]: targetId,
                }));
              }}
            />

            {showMafiaVotes && (

              <View style={styles.mafiaInfo}>

                <Text style={styles.mafiaTitle}>
                  {language === 'sr'
                    ? 'Glasovi mafije'
                    : 'Mafia votes'}
                </Text>

                <Text style={styles.description}>
                  {Object.keys(mafiaVotes).length === 0

                    ? language === 'sr'
                      ? 'Još niko nije potvrdio glas.'
                      : 'Nobody has confirmed a vote yet.'

                    : language === 'sr'
                      ? 'Glasovi se automatski osvežavaju. Možeš promeniti svoj izbor do isteka vremena.'
                      : 'Votes update automatically. You can change your choice until time expires.'}
                </Text>

                {Object.entries(votersByTarget).map(
                  ([targetId, voters]) => {

                    const target = players.find(
                      player => player.id === targetId
                    );

                    if (!target) {
                      return null;
                    }

                    return (
                      <View
                        key={targetId}
                        style={styles.mafiaVoteRow}
                      >

                        <Text style={styles.playerName}>
                          {target.nickname}
                        </Text>

                        <Text style={styles.voteTotal}>
                          {voters.length}
                        </Text>

                      </View>
                    );
                  }
                )}

              </View>
            )}

          </View>
        );
      })}

      {needsDecoy && (

        <ChoiceCard

          label={n.secondChoice}

          title={n.decoy.title}

          description={n.decoy.description}

          targets={decoyTargets}

          selectedId={decoySelection}

          disabled={disabled || submitting}

          noTargetsText={n.noTargets}

          onSelect={setDecoySelection}
        />
      )}

      <AppButton

        title={
          submitting

            ? n.confirming

            : allChoicesSaved

              ? `✓ ${n.saved}`

              : realActions.some(
                  action =>
                    action.selectedTargetId != null
                )

                ? n.change

                : n.confirm
        }

        disabled={!canSubmit}

        onPress={() => {
          void confirmChoices();
        }}
      />

      {allChoicesSaved && (

        <View style={styles.savedCard}>

          <Text style={styles.success}>
            ✓ {n.saved}
          </Text>

          <Text style={styles.description}>
            {n.savedDescription}
          </Text>

        </View>
      )}

    </View>
  );
}

export default function NightActionView({
  roomCode,
  sessionToken,
  round,
}: Props) {

  const { language, t } = useLanguage();

  const n =
    parallelNightTranslations[language];

  const {
    state,
    error,
    submitting,
    transitioning,
    remainingSeconds,
    submitChoices,
    refresh,
  } = useParallelNight(
    roomCode,
    sessionToken
  );

  const disabled =

    !state?.canAct ||

    remainingSeconds <= 0 ||

    transitioning;

  return (
    <View style={styles.container}>

      <Text style={styles.title}>
        {n.night.toUpperCase()} {round}
      </Text>

      <Text style={styles.moon}>
        🌙
      </Text>

      <Text style={styles.heading}>
        {n.citySleeps}
      </Text>

      {error != null && (

        <View style={styles.card}>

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

        <View style={styles.waitingCard}>

          <ActivityIndicator
            color={Colors.gold}
            size="large"
          />

          <Text style={styles.description}>
            {transitioning
              ? n.waiting
              : n.loading}
          </Text>

        </View>

      ) : (

        <>

          <DayTimer

            label={n.remainingTime}

            remainingSeconds={
              transitioning
                ? 0
                : remainingSeconds
            }

            totalSeconds={30}
          />

          {state.mafiaVotingRound > 1 && (

            <View style={styles.card}>

              <Text style={styles.warning}>
                {n.extraTime}
              </Text>

            </View>
          )}

          {!state.alive ? (

            <View style={styles.waitingCard}>

              <Text style={styles.moon}>
                👻
              </Text>

              <Text style={styles.heading}>
                {n.eliminated}
              </Text>

              <Text style={styles.description}>
                {n.eliminatedDescription}
              </Text>

            </View>

          ) : transitioning ||
              remainingSeconds <= 0 ? (

            <View style={styles.waitingCard}>

              <ActivityIndicator
                size="large"
                color={Colors.gold}
              />

              <Text style={styles.warning}>
                {n.timeExpired}
              </Text>

              <Text style={styles.description}>
                {n.waiting}
              </Text>

            </View>

          ) : (

            <>

              <Text style={styles.description}>
                {n.description}
              </Text>

              <NightChoices

                key={
                  `${state.round}-${state.mafiaVotingRound}`
                }

                state={state}

                submitting={submitting}

                disabled={
                  disabled ||
                  error != null
                }

                submitChoices={submitChoices}
              />

            </>
          )}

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

  moon: {
    fontSize: 48,
    textAlign: 'center',
  },

  heading: {
    color: Colors.text,
    fontSize: 23,
    fontWeight: '800',
    textAlign: 'center',
  },

  label: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },

  cardTitle: {
    color: Colors.gold,
    fontSize: 19,
    fontWeight: '800',
  },

  description: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },

  card: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },

  playerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceLight,
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 9,
    gap: 10,
  },

  selectedPlayer: {
    borderColor: Colors.gold,
  },

  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },

  avatarText: {
    color: Colors.gold,
    fontSize: 16,
    fontWeight: '800',
  },

  playerInfo: {
    flex: 1,
    gap: 4,
  },

  playerName: {
    flex: 1,
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700',
  },

  selectionIcon: {
    color: Colors.textSecondary,
    fontSize: 22,
  },

  selectedIcon: {
    color: Colors.gold,
    fontWeight: '900',
  },

  voters: {
    color: Colors.gold,
    fontSize: 12,
    fontWeight: '600',
  },

  voteBadge: {
    minWidth: 26,
    height: 26,
    paddingHorizontal: 6,
    borderRadius: 13,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  voteBadgeText: {
    color: Colors.text,
    fontWeight: '800',
    fontSize: 13,
  },

  mafiaInfo: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.mafia,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },

  mafiaTitle: {
    color: Colors.mafia,
    fontWeight: '800',
    fontSize: 17,
  },

  mafiaVoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceLight,
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },

  voteTotal: {
    color: Colors.gold,
    fontSize: 17,
    fontWeight: '800',
  },

  waitingCard: {
    padding: 22,
    backgroundColor: Colors.surface,
    borderRadius: 20,
    gap: 16,
    alignItems: 'center',
  },

  savedCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.success,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },

  success: {
    color: Colors.success,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },

  warning: {
    color: Colors.gold,
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
  },

  error: {
    color: Colors.error,
    fontSize: 14,
    textAlign: 'center',
  },
});