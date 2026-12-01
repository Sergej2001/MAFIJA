import FollowOnTv from './FollowOnTv';
import { eliminatedPlayerLabel } from '../../services/phasePresentation';
import { gameTranslations } from '../../i18n/gameTranslations';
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
import PrivateNightReportsView from './PrivateNightReportsView';

import { useRoom } from '../../stores/RoomContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useDayAction } from '../../hooks/useDayAction';

import { dayTranslations } from '../../i18n/dayTranslations';
import { nightTranslations } from '../../i18n/nightTranslations';

import {
  ApiError,
  roomService,
} from '../../services/roomService';

import { canShowNightAbilityNotice } from '../../services/nightAbilityNotice';
import { getDayApiErrorMessage } from '../../services/dayApiError';

import type { Role } from '../../types/game';

import type {
  NightResult,
  InvestigationResult,
} from '../../types/night';

interface Props {
  controllerMode?: boolean;
  roomCode: string;
  gameId: string;
  sessionToken: string;
  role: Role;
  round: number;
}

export default function DayResultsView({
  controllerMode = false,
  roomCode,
  gameId,
  sessionToken,
  role,
  round,
}: Props) {
  const { session, refreshVersion } = useRoom();
  const { language } = useLanguage();

  const d = dayTranslations[language];
  const n = nightTranslations[language];

  const {
    state,
    error,
    submitting,
    remainingSeconds,
    confirmResults,
    refresh,
  } = useDayAction(roomCode, sessionToken, gameId);

  const [result, setResult] =
    useState<NightResult | null>(null);

  const [investigation, setInvestigation] =
    useState<InvestigationResult | null>(null);

  const [resultError, setResultError] =
    useState<unknown>(null);

  const [loadingResults, setLoadingResults] =
    useState(true);

  const [refreshKey, setRefreshKey] =
    useState(0);

  useEffect(() => {
    let active = true;

    async function loadResults() {
      try {
        const nightResult =
          await roomService.getNightResult(
            roomCode,
            sessionToken
          );

        if (!active || nightResult.gameId !== gameId || nightResult.round !== round) return;

        let detectiveResult:
          InvestigationResult | null = null;

        if (role === 'DETECTIVE') {
          try {
            detectiveResult =
              await roomService.getInvestigation(
                roomCode,
                sessionToken
              );
          } catch (error) {
            if (
              !(error instanceof ApiError) ||
              error.status !== 404
            ) {
              throw error;
            }
          }
        }

        if (!active) return;

        setResult(nightResult);
        setInvestigation(
          detectiveResult?.gameId === gameId && detectiveResult.round === round ? detectiveResult : null
        );
        setResultError(null);
      } catch (error) {
        if (active) {
          setResultError(error);
        }
      } finally {
        if (active) {
          setLoadingResults(false);
        }
      }
    }

    void loadResults();

    return () => {
      active = false;
    };
  }, [
    roomCode,
    sessionToken,
    gameId,
    role,
    round,
    refreshKey,
    refreshVersion,
  ]);

  function retry() {
    setLoadingResults(true);

    setRefreshKey(previous => previous + 1);

    refresh();
  }

  const progress =
    state && state.requiredConfirmationCount > 0
      ? Math.min(
          100,
          (
            state.confirmedPlayerCount /
            state.requiredConfirmationCount
          ) * 100
        )
      : 0;

  const requestError = error ?? resultError;

  return (
    <View style={styles.container}>

      {!controllerMode && (<>
      <Text style={styles.title}>
        {d.day.toUpperCase()} {result?.round ?? state?.round ?? ''}
      </Text>

      <Text style={styles.sun}>☀️</Text>

      <Text style={styles.heading}>
        {d.cityWakes}
      </Text>

      </>)}
      {state?.phase === 'DAY_RESULTS' && state.deadline && (!controllerMode || (state.canConfirm && !state.confirmed && remainingSeconds > 0)) && (
        <DayTimer
          compact={controllerMode}
          label={controllerMode ? (d.cityWakes) : d.remainingTime}
          remainingSeconds={remainingSeconds}
          totalSeconds={15}
        />
      )}

      {canShowNightAbilityNotice(state, gameId, round) && (
          <View style={styles.card}>
            <Text accessibilityLiveRegion="polite" style={styles.warning}>
              {n.abilityBlocked}
            </Text>
          </View>
        )}

      {canShowNightAbilityNotice(state, gameId, round, 'shieldSpentTonight') && (
        <View style={styles.card}>
          <Text accessibilityLiveRegion="polite" style={styles.warning}>
            {n.shieldSpentTitle}
          </Text>
          <Text style={styles.description}>{n.shieldSpentDescription}</Text>
        </View>
      )}

      {canShowNightAbilityNotice(state, gameId, round, 'executionerBecameJester') && (
        <View style={styles.card}>
          <Text accessibilityLiveRegion="polite" style={styles.warning}>
            {n.executionerTransformedTitle}
          </Text>
          <Text style={styles.description}>{n.executionerTransformedDescription}</Text>
        </View>
      )}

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

      {(loadingResults || !state) && (
        <ActivityIndicator
          size="large"
          color={Colors.gold}
        />
      )}

      {controllerMode && state && (!state.canConfirm || state.confirmed || remainingSeconds <= 0) && <FollowOnTv />}

      {result && (
        <>
      {!controllerMode && (<>
          <View style={styles.card}>
            {result.eliminatedPlayers.length === 0 ? (
              <>
                <Text style={styles.icon}>🕊️</Text>

                <Text style={styles.success}>
                  {n.nobodyEliminated}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.icon}>💀</Text>

                <Text style={styles.heading}>
                  {n.eliminatedPlayers}
                </Text>

                {result.eliminatedPlayers.map(player => (
                  <Text
                    key={player.id}
                    style={styles.playerName}
                  >
                    {eliminatedPlayerLabel(player, role => gameTranslations[language].roles[role].name)}
                  </Text>
                ))}

                <Text style={styles.description}>
                  {result.eliminatedPlayers.length === 1
                    ? d.roleRemainsSecret
                    : d.rolesRemainSecret}
                </Text>
              </>
            )}
          </View>

          {!!result.revivedPlayers?.length && (
            <View style={styles.card}>
              <Text style={styles.heading}>{n.revivedPlayers}</Text>
              {result.revivedPlayers.map(player => (
                <Text key={player.id} style={styles.playerName}>{player.nickname}</Text>
              ))}
            </View>
          )}

      </>)}
          {result.silencedPlayer && (!controllerMode || result.silencedPlayer.id === session?.playerId) && (
            <View style={styles.card}>
              <Text style={styles.icon}>🤫</Text>

              <Text style={styles.heading}>
                {d.silenced}
              </Text>

              <Text style={styles.playerName}>
                {result.silencedPlayer.nickname}
              </Text>

              {result.silencedPlayer.id ===
                session?.playerId && (
                  <Text style={styles.warning}>
                    {d.youAreSilenced}
                  </Text>
                )}
            </View>
          )}

          {investigation && (
            <View style={styles.investigationCard}>
              <Text style={styles.icon}>🔎</Text>

              <Text style={styles.heading}>
                {n.investigation}
              </Text>

              <Text style={styles.playerName}>
                {investigation.targetNickname}
              </Text>

              <Text
                style={
                  investigation.mafia
                    ? styles.error
                    : styles.success
                }
              >
                {investigation.mafia
                  ? n.isMafia
                  : n.isNotMafia}
              </Text>
            </View>
          )}
        </>
      )}

      {(role === 'INFORMANT' || role === 'JOURNALIST') && (
        <PrivateNightReportsView
          key={role}
          role={role}
          roomCode={roomCode}
          sessionToken={sessionToken}
          gameId={gameId}
          round={round}
        />
      )}

      {state && (
        <>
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
          ) : state.confirmed ? (
            <View style={styles.card}>
              <Text style={styles.success}>
                ✓ {d.confirmed}
              </Text>

              <Text style={styles.description}>
                {d.waitingForPlayers}
              </Text>
            </View>
          ) : state.canConfirm ? (
            <AppButton
              title={
                submitting
                  ? d.confirming
                  : d.continue
              }
              disabled={
                submitting ||
                remainingSeconds <= 0 ||
                loadingResults ||
                !result ||
                requestError != null
              }
              onPress={() => {
                void confirmResults();
              }}
            />
          ) : null}

      {!controllerMode && (<>
          <View style={styles.card}>
            <View style={styles.progressHeader}>
              <Text style={styles.description}>
                {d.confirmedPlayers}
              </Text>

              <Text style={styles.success}>
                {state.confirmedPlayerCount}/
                {state.requiredConfirmationCount}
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
    gap: 18,
  },

  title: {
    fontSize: 30,
    fontWeight: '900',
    color: Colors.gold,
    textAlign: 'center',
  },

  sun: {
    fontSize: 85,
    textAlign: 'center',
  },

  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.text,
    textAlign: 'center',
  },

  card: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 20,
    gap: 12,
    alignItems: 'center',
  },

  investigationCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: Colors.civilian,
    padding: 20,
    gap: 12,
    alignItems: 'center',
  },

  icon: {
    fontSize: 45,
  },

  playerName: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '700',
  },

  description: {
    color: Colors.textSecondary,
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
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
    lineHeight: 23,
    textAlign: 'center',
  },

  error: {
    color: Colors.error,
    fontSize: 15,
    fontWeight: '600',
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
    height: 10,
    width: '100%',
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