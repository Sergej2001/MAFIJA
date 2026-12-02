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

import { investigation as theme } from '../investigation/theme';
import { InvestigationButton } from '../investigation/controls';
import { CaseDocument, EvidenceStamp } from '../investigation/surfaces';
import { InvestigationNotice, PlayerDossierGrid } from '../investigation/dossiers';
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

      {!controllerMode && <CaseDocument title={d.cityWakes}>
        <EvidenceStamp label={`${d.day} ${result?.round ?? state?.round ?? ''}`.trim()} />

      </CaseDocument>}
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

          <InvestigationButton
            label={d.retry}
            variant="paper"
            onPress={retry}
          />
        </View>
      )}

      {(loadingResults || !state) && (
        <ActivityIndicator
          size="large"
          color={theme.color.accent}
        />
      )}

      {controllerMode && state && (!state.canConfirm || state.confirmed || remainingSeconds <= 0) && <FollowOnTv />}

      {result && (
        <>
      {!controllerMode && (<>
          <View style={styles.card}>
            {result.eliminatedPlayers.length === 0 ? (
              <>

                <Text style={styles.success}>
                  {n.nobodyEliminated}
                </Text>
              </>
            ) : (
              <>

                <Text style={styles.heading}>
                  {n.eliminatedPlayers}
                </Text>

                <PlayerDossierGrid players={result.eliminatedPlayers.map(player => ({
                  id: player.id, name: eliminatedPlayerLabel(player, role => gameTranslations[language].roles[role].name),
                  language, status: 'eliminated', portraitRole: player.role,
                }))} />

                {result.eliminatedPlayers.some(player => !player.role) && (
                  <Text style={styles.description}>
                    {result.eliminatedPlayers.filter(player => !player.role).length === 1
                      ? d.roleRemainsSecret
                      : d.rolesRemainSecret}
                  </Text>
                )}
              </>
            )}
          </View>

          {!!result.revivedPlayers?.length && (
            <View style={styles.card}>
              <Text style={styles.heading}>{n.revivedPlayers}</Text>
              <PlayerDossierGrid players={result.revivedPlayers.map(player => ({
                id: player.id, name: player.nickname, language, status: 'active',
              }))} />
            </View>
          )}

      </>)}
          {result.silencedPlayer && (!controllerMode || result.silencedPlayer.id === session?.playerId) && (
            <View style={styles.card}>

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

              <Text style={styles.heading}>
                {d.eliminated}
              </Text>

              <Text style={styles.description}>
                {d.eliminatedDescription}
              </Text>
            </View>
          ) : state.confirmed ? (
            <View style={styles.card}>
              <InvestigationNotice tone="success" message={d.confirmed} />

              <Text style={styles.description}>
                {d.waitingForPlayers}
              </Text>
            </View>
          ) : state.canConfirm ? (
            <InvestigationButton
              label={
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

  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: theme.color.ink,
    textAlign: 'center',
  },

  card: {
    backgroundColor: theme.color.paper,
    borderRadius: theme.border.corner,
    padding: 20,
    gap: 12,
    alignItems: 'center',
  },

  investigationCard: {
    backgroundColor: theme.color.paper,
    borderRadius: theme.border.corner,
    borderWidth: 2,
    borderColor: theme.color.active,
    padding: 20,
    gap: 12,
    alignItems: 'center',
  },

  playerName: {
    color: theme.color.ink,
    fontSize: 20,
    fontWeight: '700',
  },

  description: {
    color: theme.color.secondary,
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
  },

  success: {
    color: theme.color.active,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },

  warning: {
    color: theme.color.accent,
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
  },

  error: {
    color: theme.color.destructive,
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
    backgroundColor: theme.color.paperLight,
    borderRadius: 10,
    overflow: 'hidden',
  },

  fill: {
    height: '100%',
    backgroundColor: theme.color.active,
    borderRadius: 10,
  },
});
