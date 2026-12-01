import FollowOnTv from './FollowOnTv';
import { phaseSeconds } from '../../services/phasePresentation';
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
import { isValidJournalistPair, toggleJournalistTarget } from '../../services/journalistTargets';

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
  ParallelNightAction,
  ParallelNightState,
  ParallelNightActionType,
} from '../../types/parallelNight';

import type {
  NightPlayer,
} from '../../types/night';

interface Props {
  controllerMode?: boolean;
  roomCode: string;
  gameId: string;
  sessionToken: string;
  round: number;
}

interface ChoiceCardProps {
  label?: string;
  title: string;
  description: string;
  targets: NightPlayer[];
  selectedId?: string | null;
  selectedIds?: readonly string[];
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
  selectedIds,
  disabled,
  noTargetsText,
  onSelect,
  votersByTarget,
  votedLabel,
}: ChoiceCardProps) {

  return (
    <View style={styles.card}>

      {label && (
        <Text style={styles.label}>
          {label}
        </Text>
      )}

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
          selectedId === target.id || selectedIds?.includes(target.id) === true;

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

function JournalistChoices({
  action,
  locked,
  disabled,
  submitting,
  submitChoices,
}: Omit<NightChoicesProps, 'state'> & { action: ParallelNightAction; locked: boolean }) {
  const { language } = useLanguage();
  const n = parallelNightTranslations[language];
  const text = n.actions.COMPARE_TEAMS;
  const saved = action.selectedTargetIds ?? [];
  const [draft, setDraft] = useState<readonly string[] | null>(null);
  const selected = locked ? saved : (draft ?? saved).filter(id =>
    action.availableTargets.some(player => player.id === id)
  );
  const hasEnoughTargets = action.availableTargets.length >= 2;
  const unchanged = selected.length === 2 && saved.length === 2 && selected.every(id => saved.includes(id));

  async function confirmPair() {
    if (isValidJournalistPair(selected, action.availableTargets)) {
      const [targetId, secondTargetId] = selected;
      const ok = await submitChoices([{ actionType: 'COMPARE_TEAMS', targetId, secondTargetId }]);
      if (ok) setDraft(null);
    }
  }

  return (
    <View style={styles.container}>
      <ChoiceCard
        label={`${selected.length}/2`}
        title={text.title}
        description={locked ? text.locked : hasEnoughTargets ? text.description : text.notEnoughTargets}
        targets={action.availableTargets}
        selectedIds={selected}
        disabled={locked || disabled || submitting || !hasEnoughTargets}
        noTargetsText={n.noTargets}
        onSelect={id => setDraft(toggleJournalistTarget(selected, id, action.availableTargets))}
      />
      <AppButton
        title={submitting ? n.confirming : unchanged ? `✓ ${n.saved}` : saved.length ? n.change : n.confirm}
        disabled={locked || disabled || submitting || unchanged || !isValidJournalistPair(selected, action.availableTargets)}
        onPress={() => void confirmPair()}
      />
    </View>
  );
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

  const actions = state.actions;

  const players =
    session?.room.players ?? [];

  const isMafia = actions.some(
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

    const action = actions.find(
      item =>
        item.actionType === actionType
    );

    return (
      drafts[actionType] ??
      action?.selectedTargetId ??
      null
    );
  }

  const editableActions = actions.filter(action => !action.locked);
  const choices: NightChoice[] = editableActions.flatMap(action => {
    const targetId = selectedTarget(action.actionType);
    return targetId ? [{ actionType: action.actionType, targetId }] : [];
  });

  const canSaveSeparately = editableActions.some(action => action.optional);
  const validChoices =
    choices.length > 0 &&
    (canSaveSeparately || choices.length === editableActions.length) &&
    choices.every(choice => actions.some(action =>
      action.actionType === choice.actionType &&
      action.availableTargets.some(target => target.id === choice.targetId)
    ));

  const allChoicesSaved =
    validChoices &&
    editableActions.every(action => action.selectedTargetId === selectedTarget(action.actionType));

  const canSubmit = !disabled && !submitting && validChoices && !allChoicesSaved;

  const clearable = actions.find(action => action.actionType === 'SHERIFF_ATTACK' || action.actionType === 'REVIVE');

  async function skipOptionalAction() {
    if (!clearable) return;
    const actionType = clearable.actionType;
    const saved = await submitChoices([{ actionType, targetId: null }]);
    if (saved) setDrafts(previous => ({ ...previous, [actionType]: undefined }));
  }

  async function confirmChoices() {
    if (canSubmit) {
      await submitChoices(choices);
      setDrafts({});
    }
  }

  return (
    <View style={styles.container}>

      {actions.map((action, index) => {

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
                actions.length > 1
                  ? [n.firstChoice, n.secondChoice][index]
                  : undefined
              }

              title={info.title}

              description={action.locked ? n.lockedChoice : info.description}

              targets={action.availableTargets}

              selectedId={
                selectedTarget(action.actionType)
              }

              disabled={disabled || submitting || action.locked === true}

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
                  {n.submittedMafiaVotes}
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

      <AppButton

        title={
          submitting

            ? n.confirming

            : allChoicesSaved

              ? `✓ ${n.saved}`

              : actions.some(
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

      {clearable && (
        <AppButton
          title={clearable.actionType === 'REVIVE' ? n.skipRevival : n.skipSheriffAttack}
          variant="text"
          disabled={disabled || submitting || clearable.locked === true}
          onPress={() => void skipOptionalAction()}
        />
      )}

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
  controllerMode = false,
  roomCode,
  gameId,
  sessionToken,
  round,
}: Props) {

  const { session } = useRoom();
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
    submission,
    refresh,
  } = useParallelNight(
    roomCode,
    sessionToken,
    gameId
  );

  const disabled =

    !state?.canAct ||

    remainingSeconds <= 0 ||

    transitioning;

  return (
    <View style={styles.container}>

      {!controllerMode && (<>
      <Text style={styles.title}>
        {n.night.toUpperCase()} {round}
      </Text>

      <Text style={styles.moon}>
        🌙
      </Text>

      <Text style={styles.heading}>
        {n.citySleeps}
      </Text>

      </>)}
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

      {(!controllerMode || (state.canAct && remainingSeconds > 0 && state.actions.some(action => !action.locked))) && (<>
          <DayTimer
            compact={controllerMode}

            label={controllerMode ? (language === "sr" ? "Noć" : "Night") : n.remainingTime}

            remainingSeconds={
              transitioning
                ? 0
                : remainingSeconds
            }

            totalSeconds={phaseSeconds(session?.room, gameId, 'NIGHT', state.mafiaVotingRound > 1)}
          />

      </>)}
          {controllerMode && (!state.canAct || remainingSeconds <= 0 || !state.actions.some(action => !action.locked)) && <FollowOnTv />}

          {state.mafiaVotingRound > 1 && (!controllerMode || state.canAct) && (

            <View style={styles.card}>

              <Text style={styles.warning}>
                {n.extraTime}
              </Text>

            </View>
          )}

          {submission && submission.choices.length > 1 && (
            <View style={styles.card} accessibilityLiveRegion="polite">
              {submission.choices.map((choice, index) => {
                const action = state.actions.find(item => item.actionType === choice.actionType);
                const confirmed = submission.statuses[index] === 'accepted' ||
                  (submission.statuses[index] === 'unconfirmed' && submission.mafiaVotingRound === state.mafiaVotingRound &&
                    action?.selectedTargetId === choice.targetId);
                const labels = language === 'sr'
                  ? { accepted: n.saved, rejected: 'Odbijeno', unsent: 'Nije poslato', unconfirmed: 'Nije potvrđeno' }
                  : { accepted: n.saved, rejected: 'Rejected', unsent: 'Not sent', unconfirmed: 'Unconfirmed' };
                const status = labels[confirmed ? 'accepted' : submission.statuses[index]];
                return <Text key={choice.actionType} style={styles.description}>{n.actions[choice.actionType].title} · {status}</Text>;
              })}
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

          ) : state.actions.length === 0 ? (
            <View style={styles.waitingCard}>
              <Text style={styles.description}>{n.noActions}</Text>
            </View>
          ) : (

            <>

              <Text style={styles.description}>
                {n.description}
              </Text>

              {state.actions[0]?.actionType === 'COMPARE_TEAMS' ? (
                <JournalistChoices
                  key={`${state.round}-${state.mafiaVotingRound}`}
                  action={state.actions[0]}
                  locked={state.actions[0].locked === true}
                  submitting={submitting}
                  disabled={disabled || error != null}
                  submitChoices={submitChoices}
                />
              ) : (
                <NightChoices
                  key={`${state.round}-${state.mafiaVotingRound}`}
                  state={state}
                  submitting={submitting}
                  disabled={disabled || error != null}
                  submitChoices={submitChoices}
                />
              )}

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