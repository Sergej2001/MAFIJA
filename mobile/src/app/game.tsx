import FollowOnTv from '../components/game/FollowOnTv';
import { CinemaHostPanel } from '../components/cinema/CinemaHostPanel';
import { useOptionalAudio } from '../audio/AudioProvider';
import { RoomAudioPanel } from '../audio/RoomAudioPanel';
import { useEffect, useRef, useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';

import { Redirect, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors } from '../constants/colors';
import { AppButton } from '../components/ui/AppButton';

import DayTimer from '../components/game/DayTimer';
import { dayTranslations } from '../i18n/dayTranslations';

import NightActionView from '../components/game/NightActionView';
import DayResultsView from '../components/game/DayResultsView';
import PrivateNightReportsView from '../components/game/PrivateNightReportsView';
import { nightTranslations } from '../i18n/nightTranslations';
import { currentLifecycleNotice } from '../services/lifecycleNotice';
import DiscussionView from '../components/game/DiscussionView';
import VotingView from '../components/game/VotingView';
import VoteResultsView from '../components/game/VoteResultsView';
import GameOverView from '../components/game/GameOverView';

import { useRoom } from '../stores/RoomContext';
import { useLanguage } from '../i18n/LanguageContext';

import { departureTranslations } from '../i18n/departureTranslations';
import { gameTranslations } from '../i18n/gameTranslations';

import { roomService } from '../services/roomService';
import { getApiErrorMessage } from '../services/apiError';

export default function GameScreen() {
  const audio = useOptionalAudio();
  const { session, game, privateRole, clockOffset, connectionError, refreshRoom, leaveGame } = useRoom();
  const { language, t } = useLanguage();
  const g = gameTranslations[language];
  const departure = departureTranslations[language];
  const [confirmDeparture, setConfirmDeparture] = useState(false);
  const submittingDeparture = useRef(false);
  const [savingDeparture, setSavingDeparture] = useState(false);
  const [departureError, setDepartureError] = useState(false);
  const host = session?.room.players.find(player => player.host);
  const [initialHost, setInitialHost] = useState<{ gameId: string; playerId: string }>();


  const [confirmingGameId, setConfirmingGameId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  const [visibleRoleGameId, setVisibleRoleGameId] = useState<string | null>(null);

  const sessionToken = session?.sessionToken;
  const roomGameId = session?.room.gameId;
  if (host && roomGameId && initialHost?.gameId !== roomGameId) {
    setInitialHost({ gameId: roomGameId, playerId: host.id });
  }
  const currentGameId = useRef(roomGameId);
  const roleRevealDeadline = game?.roleRevealDeadline;

  useEffect(() => {
    currentGameId.current = roomGameId;
    return () => {
      currentGameId.current = undefined;
    };
  }, [roomGameId, sessionToken]);

  useEffect(() => {
    if (!roleRevealDeadline) return;
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, [roleRevealDeadline]);

  const roleRevealSeconds = roleRevealDeadline
    ? Math.min(30, Math.max(0, Math.ceil(
        (Date.parse(roleRevealDeadline) - (now + clockOffset)) / 1000
      )))
    : 0;

  useEffect(() => {
    if (game?.phase !== 'ROLE_REVEAL' || !privateRole || privateRole.ready) return;
    audio?.feedback('reveal');
  }, [audio, game, privateRole]);

  if (!session) {
    return <Redirect href="/" />;
  }

  if (session.room.status === 'WAITING') {
    return <Redirect href="/lobby" />;
  }

  const displayedSession = session;
  async function requestDeparture() {
    if (submittingDeparture.current || !displayedSession.room.gameId) return;
    submittingDeparture.current = true;
    setSavingDeparture(true);
    setDepartureError(false);
    try {
      await leaveGame(displayedSession.room.gameId, displayedSession.sessionToken);
    } catch {
      setDepartureError(true);
    } finally {
      submittingDeparture.current = false;
      setSavingDeparture(false);
    }
  }

  const departureControl = confirmDeparture ? (
    <View style={styles.statusCard}>
      <Text style={styles.description}>{departure.warning}</Text>
      {departureError && (
        <Text accessibilityLiveRegion="polite" style={styles.description}>{departure.saveError}</Text>
      )}
      <AppButton
        title={departure.confirm}
        onPress={() => void requestDeparture()}
        disabled={savingDeparture}
      />
      <AppButton
        title={departure.cancel}
        variant="text"
        onPress={() => setConfirmDeparture(false)}
        disabled={savingDeparture}
      />
    </View>
  ) : (
    <AppButton
      title={departure.leave}
      variant="text"
      onPress={() => setConfirmDeparture(true)}
      disabled={!session.room.gameId}
    />
  );

  const confirming = game !== null && confirmingGameId === game.gameId;

  async function confirmRole() {
    if (
      !session ||
      !game ||
      session.room.gameId !== game.gameId ||
      confirming ||
      roleRevealSeconds <= 0 ||
      privateRole?.ready
    ) {
      return;
    }

    const gameId = game.gameId;
    setConfirmingGameId(gameId);

    try {
      await roomService.confirmRole(
        session.room.code,
        session.sessionToken,
        gameId
      );

      if (currentGameId.current !== gameId) return;

      audio?.feedback('roleConfirmed');
      refreshRoom();
    } catch (error) {
      if (currentGameId.current !== gameId) return;

      Alert.alert(
        t.network.error,
        getApiErrorMessage(
          error,
          t.network
        )
      );
    } finally {
      setConfirmingGameId(current => current === gameId ? null : current);
    }
  }

  if (!game || game.gameId !== session.room.gameId || !privateRole) {
    return (
      <SafeAreaView style={styles.container}>

        <Stack.Screen
          options={{
            gestureEnabled: false,
          }}
        />

        {departureControl}

        <View style={styles.centerContent}>

          <ActivityIndicator size="large" color={Colors.gold} />
          <Text style={styles.description}>{g.loading}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const roleInfo =
    g.roles[privateRole.role];

  const teamColor =
    privateRole.team === 'MAFIA'
      ? Colors.mafia
      : privateRole.team === 'TOWN'
        ? Colors.civilian
        : Colors.neutral;

  const teammates =
    session.room.players.filter(
      player =>
        privateRole.mafiaTeammateIds.includes(
          player.id
        ) &&
        player.id !== session.playerId
    );

  const partner =
    session.room.players.find(
      player =>
        player.id === privateRole.partnerId
    );

  const executionerTarget = session.room.players.find(player => player.id === privateRole.executionerTargetId);

  const mimicTarget = session.room.players.find(player => player.id === privateRole.mimicTargetId);
  const lifeNotice = currentLifecycleNotice(privateRole, game);
  const night = nightTranslations[language];

  const isReady =
    privateRole.ready;

  const readyProgress =
    game.totalPlayerCount > 0
      ? Math.min(
          1,
          game.readyPlayerCount /
            game.totalPlayerCount
        )
      : 0;

  const isDayPhase =
    game.phase === 'DAY_RESULTS' ||
    game.phase === 'DISCUSSION' ||
    game.phase === 'VOTING' ||
    game.phase === 'VOTE_RESULTS';

  const phaseKey =
    `${session.room.code}-${session.playerId}-${game.gameId}-${game.round}-${game.phase}`;

  const controllerMode = session.cinemaControllerActive === true && !connectionError;
  const phaseProps = {
    controllerMode,
    roomCode: session.room.code,
    sessionToken: session.sessionToken,
    round: game.round,
    gameId: game.gameId,
  };

  function renderPrivateRole() {
    return (
      <>
        <View
          style={[
            styles.roleCard,
            {
              borderColor: teamColor,
            },
          ]}
        >
          <Text style={styles.roleIcon}>
            {roleInfo.icon}
          </Text>

          <Text
            style={[
              styles.roleName,
              { color: teamColor },
            ]}
          >
            {roleInfo.name.toUpperCase()}
          </Text>

          <Text
            style={[
              styles.teamName,
              { color: teamColor },
            ]}
          >
            {g.teams[privateRole!.team]}
          </Text>

          <Text style={styles.description}>
            {roleInfo.description}
          </Text>

          {mimicTarget && (
            <View style={styles.statusCard}>
              <Text style={styles.label}>{g.executionerTarget}</Text>
              <Text style={styles.playerName}>{mimicTarget.nickname}</Text>
              <Text style={styles.description}>{g.mimicWaiting}</Text>
            </View>
          )}

          {privateRole?.revivalAvailable !== undefined && (
            <Text style={styles.description}>
              {privateRole.revivalAvailable ? g.revivalAvailable : g.revivalSpent}
            </Text>
          )}

          {executionerTarget && (
            <View style={styles.statusCard}>
              <Text style={styles.label}>{g.executionerTarget}</Text>
              <Text style={styles.playerName}>{executionerTarget.nickname}</Text>
            </View>
          )}

          {privateRole?.role === 'SERIAL_KILLER' && privateRole.shieldAvailable !== undefined && (
            <Text style={styles.description}>
              {privateRole.shieldAvailable ? g.shieldAvailable : g.shieldSpent}
            </Text>
          )}

          {teammates.length > 0 && (
            <View style={styles.statusCard}>

              <Text style={styles.label}>
                {g.teammates}
              </Text>

              {teammates.map(player => (
                <Text
                  key={player.id}
                  style={styles.playerName}
                >
                  {player.nickname}
                </Text>
              ))}

            </View>
          )}

          {partner && (
            <View style={styles.statusCard}>

              <Text style={styles.label}>
                {g.partner}
              </Text>

              <Text style={styles.playerName}>
                {partner.nickname}
              </Text>

            </View>
          )}
        </View>

        <Text style={styles.warning}>
          {g.keepSecret}
        </Text>
      </>
    );
  }

  function renderPhase() {
    switch (game?.phase) {

      case 'NIGHT':
        return (
          <NightActionView
            key={phaseKey}
            {...phaseProps}
          />
        );

      case 'DAY_RESULTS':
        return (
          <DayResultsView
            key={phaseKey}
            controllerMode={controllerMode}
            gameId={phaseProps.gameId}
            roomCode={phaseProps.roomCode}
            sessionToken={phaseProps.sessionToken}
            role={privateRole!.role}
            round={phaseProps.round}
          />
        );

      case 'DISCUSSION':
        return (
          <DiscussionView
            key={phaseKey}
            {...phaseProps}
          />
        );

      case 'VOTING':
        return (
          <VotingView
            key={phaseKey}
            {...phaseProps}
          />
        );

      case 'VOTE_RESULTS':
        return (
          <VoteResultsView
            key={phaseKey}
            {...phaseProps}
          />
        );

      case 'GAME_OVER':
        return (
          <GameOverView
            key={phaseKey}
            controllerMode={controllerMode}
            gameId={phaseProps.gameId}
            roomCode={phaseProps.roomCode}
            sessionToken={phaseProps.sessionToken}
          />
        );

      case 'ROLE_REVEAL':
        return (
          <>
            <Text style={styles.title}>
              {g.secretRole}
            </Text>

            {(!controllerMode || !isReady) && <DayTimer
              compact={controllerMode}
              label={dayTranslations[language].remainingTime}
              remainingSeconds={roleRevealSeconds}
              totalSeconds={30}
            />}

            {!isReady ? (
              <>
                {renderPrivateRole()}

                <AppButton
                  title={
                    confirming
                      ? g.confirming
                      : g.ready
                  }
                  onPress={confirmRole}
                  disabled={confirming || roleRevealSeconds <= 0}
                />
              </>
            ) : controllerMode ? <FollowOnTv /> : (
              <View style={styles.waitingCard}>

                <Text style={styles.readyIcon}>
                  ✓
                </Text>

                <Text style={styles.waitingTitle}>
                  {g.waiting}
                </Text>

                <Text style={styles.description}>
                  {g.waitingDescription}
                </Text>

              </View>
            )}

            {!controllerMode && <View style={styles.progressCard}>

              <View style={styles.progressHeader}>

                <Text style={styles.label}>
                  {g.readyPlayers}
                </Text>

                <Text style={styles.playerCount}>
                  {game.readyPlayerCount}/
                  {game.totalPlayerCount}
                </Text>

              </View>

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${readyProgress * 100}%`,
                    },
                  ]}
                />
              </View>

            </View>}
          </>
        );

      default:
        return (
          <View style={styles.centerContent}>
            <ActivityIndicator
              size="large"
              color={Colors.gold}
            />
          </View>
        );
    }
  }

  return (
    <SafeAreaView
      style={[
        styles.container,
        game.phase === 'NIGHT' &&
          styles.nightContainer,
        isDayPhase &&
          styles.dayContainer,
      ]}
    >
      <Stack.Screen
        options={{
          gestureEnabled: false,
        }}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >

        {departureControl}
        <RoomAudioPanel />
        <CinemaHostPanel />

        {!controllerMode && host && initialHost?.gameId === game.gameId && host.id !== initialHost.playerId && (
          <Text accessibilityLiveRegion="polite" style={styles.description}>{departure.newHost(host.nickname)}</Text>
        )}
        {!controllerMode && session.room.players.filter(player => player.departed).map(player => (
          <Text key={player.id} accessibilityLiveRegion="polite" style={styles.description}>
            {departure.departed(player.nickname)}
          </Text>
        ))}

        {connectionError && (
          <Text accessibilityLiveRegion="polite" style={styles.description}>
            {t.reconnection.offline}
          </Text>
        )}

        {game.phase !== 'ROLE_REVEAL' && (
          <>
            <AppButton
              title={visibleRoleGameId === game.gameId ? g.hideRole : g.showRole}
              variant="text"
              onPress={() => setVisibleRoleGameId(
                current => current === game.gameId ? null : game.gameId
              )}
            />
            {visibleRoleGameId === game.gameId && (
              <>
                {renderPrivateRole()}
                {(privateRole.reportRoles ?? []).map(role => (
                  <PrivateNightReportsView
                    key={`${game.gameId}-${role}`}
                    role={role}
                    roomCode={phaseProps.roomCode}
                    sessionToken={phaseProps.sessionToken}
                    gameId={game.gameId}
                  />
                ))}
              </>
            )}
          </>
        )}

        {lifeNotice && (
          <View style={styles.statusCard} accessibilityLiveRegion="polite">
            {lifeNotice.revived && (
              <>
                <Text style={styles.label}>{night.revivedTitle}</Text>
                <Text style={styles.description}>{night.revivedDescription} {roleInfo.name}</Text>
              </>
            )}
            {lifeNotice.revivedSomeone && <Text style={styles.description}>{night.revivalSuccess}</Text>}
            {lifeNotice.silencerTransformed && (
              <>
                <Text style={styles.label}>{night.silencerTransformedTitle}</Text>
                <Text style={styles.description}>{night.silencerTransformedDescription}</Text>
              </>
            )}
            {lifeNotice.transformed && (
              <>
                <Text style={styles.label}>{night.mimicTransformedTitle}</Text>
                <Text style={styles.description}>{night.mimicTransformedDescription} {roleInfo.name}</Text>
                <Text style={styles.description}>{roleInfo.description}</Text>
              </>
            )}
          </View>
        )}

        {renderPhase()}

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  nightContainer: {
    backgroundColor: Colors.night,
  },

  dayContainer: {
    backgroundColor: Colors.day,
  },

  content: {
    flexGrow: 1,
    padding: 24,
    gap: 24,
  },

  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 24,
  },

  title: {
    fontSize: 30,
    fontWeight: '800',
    color: Colors.gold,
    textAlign: 'center',
  },

  roleCard: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    borderWidth: 2,
    padding: 24,
    alignItems: 'center',
    gap: 18,
  },

  roleIcon: {
    fontSize: 80,
  },

  roleName: {
    fontSize: 30,
    fontWeight: '900',
    textAlign: 'center',
  },

  teamName: {
    fontSize: 18,
    fontWeight: '600',
  },

  description: {
    color: Colors.textSecondary,
    fontSize: 16,
    lineHeight: 25,
    textAlign: 'center',
  },

  statusCard: {
    backgroundColor: Colors.surfaceLight,
    width: '100%',
    borderRadius: 14,
    padding: 16,
    gap: 10,
    alignItems: 'center',
  },

  label: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontWeight: '600',
  },

  playerName: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700',
  },

  warning: {
    color: Colors.gold,
    textAlign: 'center',
    fontSize: 14,
  },

  waitingCard: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    alignItems: 'center',
    padding: 28,
    gap: 20,
  },

  readyIcon: {
    fontSize: 70,
    fontWeight: '800',
    color: Colors.success,
  },

  waitingTitle: {
    fontSize: 22,
    color: Colors.text,
    fontWeight: '700',
    textAlign: 'center',
  },

  progressCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 20,
    gap: 14,
  },

  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  playerCount: {
    color: Colors.success,
    fontSize: 18,
    fontWeight: '700',
  },

  progressTrack: {
    backgroundColor: Colors.surfaceLight,
    height: 10,
    borderRadius: 10,
    overflow: 'hidden',
  },

  progressFill: {
    backgroundColor: Colors.success,
    height: '100%',
    borderRadius: 10,
  },

  error: {
    color: Colors.error,
    fontSize: 14,
    textAlign: 'center',
  },
});