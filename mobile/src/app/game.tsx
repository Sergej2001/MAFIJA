import { investigation } from '../components/investigation/theme';
import { InvestigationNotice } from '../components/investigation/dossiers';
import { PrivateRolePeekPreview, PrivateRolePeekTrigger, usePrivateRolePeek } from '../components/investigation/PrivateRolePeek';
import { RoleRevealFlip } from '../components/investigation/RoleRevealFlip';
import { CaseDocument, DocumentText, EvidenceStamp, InvestigationScreen } from '../components/investigation/surfaces';
import FollowOnTv from '../components/game/FollowOnTv';
import { useOptionalAudio } from '../audio/AudioProvider';
import { RoomControls } from '../components/investigation/RoomControls';
import { useEffect, useRef, useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

import { Redirect, Stack } from 'expo-router';

import { InvestigationButton, InvestigationDialog, InvestigationErrorDialog } from '../components/investigation/controls';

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
import { helpCopy } from '../i18n/helpTranslations';
import { roleDossiers } from '../i18n/roleDossiers';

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


  const [roleError, setRoleError] = useState<{ gameId: string; message: string }>();
  const [confirmingGameId, setConfirmingGameId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  const [reportsGameId, setReportsGameId] = useState<string | null>(null);
  const [openedRoleScope, setOpenedRoleScope] = useState<string | null>(null);

  const sessionToken = session?.sessionToken;
  const roomGameId = session?.room.gameId;
  const peekScope = session && game && privateRole?.gameId === game.gameId
    && session.room.status === 'IN_PROGRESS' && roomGameId === game.gameId
    && game.phase !== 'ROLE_REVEAL' && game.phase !== 'GAME_OVER'
    && !connectionError && !confirmDeparture && !savingDeparture
    ? JSON.stringify([session.room.id, session.playerId, game.gameId, game.round, game.phase, privateRole.role, privateRole.team])
    : null;
  const peek = usePrivateRolePeek(peekScope);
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
      <Text style={styles.paperDescription}>{departure.warning}</Text>
      {departureError && (
        <Text accessibilityLiveRegion="polite" style={styles.paperDescription}>{departure.saveError}</Text>
      )}
      <InvestigationButton
        label={departure.confirm}
        variant="destructive"
        onPress={() => void requestDeparture()}
        disabled={savingDeparture}
      />
      <InvestigationButton
        label={departure.cancel}
        variant="paper"
        onPress={() => setConfirmDeparture(false)}
        disabled={savingDeparture}
      />
    </View>
  ) : (
    <InvestigationButton
      label={departure.leave}
      variant="outline"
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

      setRoleError({ gameId, message: getApiErrorMessage(error, t.network) });
    } finally {
      setConfirmingGameId(current => current === gameId ? null : current);
    }
  }

  if (!game || game.gameId !== session.room.gameId || !privateRole) {
    return (
      <InvestigationScreen>

        <Stack.Screen
          options={{
            gestureEnabled: false,
          }}
        />

        {departureControl}

        <View style={styles.centerContent}>

          <ActivityIndicator size="large" color={investigation.color.light} />
          <Text style={styles.description}>{g.loading}</Text>
        </View>
      </InvestigationScreen>
    );
  }

  const roleInfo =
    g.roles[privateRole.role];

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

  const privateCard = { role: privateRole.role, team: privateRole.team, language };
  const revealScope = `${session.room.id}/${session.playerId}/${game.gameId}`;
  const help = helpCopy[language];
  const victory = roleDossiers[privateRole.role][language].victory ?? (privateRole.team === 'MAFIA' ? help.mafiaWin : help.townWin);
  const roleConfirmation = game.phase === 'ROLE_REVEAL' && !isReady && openedRoleScope === revealScope
    ? <InvestigationButton label={confirming ? g.confirming : g.ready} onPress={confirmRole}
        disabled={confirming || roleRevealSeconds <= 0} /> : undefined;
  const peekDetails = [
    executionerTarget || mimicTarget ? `${g.executionerTarget}: ${(executionerTarget ?? mimicTarget)?.nickname}` : null,
    partner ? `${g.partner}: ${partner.nickname}` : null,
    teammates.length ? `${g.teammates}: ${teammates.map(player => player.nickname).join(', ')}` : null,
    privateRole.revivalAvailable === undefined ? null : privateRole.revivalAvailable ? g.revivalAvailable : g.revivalSpent,
    privateRole.role !== 'SERIAL_KILLER' || privateRole.shieldAvailable === undefined
      ? null : privateRole.shieldAvailable ? g.shieldAvailable : g.shieldSpent,
  ].filter(detail => detail !== null);

  function renderPrivateRoleDocument() {
    return (
      <>
        <CaseDocument title={help.ability} compact
          stamp={<EvidenceStamp label={language === 'sr' ? 'POVERLJIVO' : 'CONFIDENTIAL'} />}>
          <DocumentText>{roleInfo.description}</DocumentText>
          <Text accessibilityRole="header" style={styles.privateLabel}>{help.victory}</Text>
          <DocumentText>{victory}</DocumentText>
          {mimicTarget && (
            <CaseDocument>
              <Text style={styles.privateLabel}>{g.executionerTarget}</Text>
              <DocumentText>{mimicTarget.nickname}</DocumentText>
              <DocumentText>{g.mimicWaiting}</DocumentText>
            </CaseDocument>
          )}

          {privateRole?.revivalAvailable !== undefined && (
            <DocumentText>
              {privateRole.revivalAvailable ? g.revivalAvailable : g.revivalSpent}
            </DocumentText>
          )}

          {executionerTarget && (
            <CaseDocument>
              <Text style={styles.privateLabel}>{g.executionerTarget}</Text>
              <DocumentText>{executionerTarget.nickname}</DocumentText>
            </CaseDocument>
          )}

          {privateRole?.role === 'SERIAL_KILLER' && privateRole.shieldAvailable !== undefined && (
            <DocumentText>
              {privateRole.shieldAvailable ? g.shieldAvailable : g.shieldSpent}
            </DocumentText>
          )}

          {teammates.length > 0 && (
            <CaseDocument>

              <Text style={styles.privateLabel}>
                {g.teammates}
              </Text>

              {teammates.map(player => (
                <Text
                  key={player.id}
                  style={styles.privateLabel}
                >
                  {player.nickname}
                </Text>
              ))}

            </CaseDocument>
          )}

          {partner && (
            <CaseDocument>

              <Text style={styles.privateLabel}>
                {g.partner}
              </Text>

              <DocumentText>
                {partner.nickname}
              </DocumentText>

            </CaseDocument>
          )}
        </CaseDocument>

        <Text style={styles.warning}>{g.keepSecret}</Text>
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
              <RoleRevealFlip key={revealScope} role={privateCard.role} team={privateCard.team} language={language}
                opened={openedRoleScope === revealScope}
                motionAvailable={roleRevealSeconds > 0 && !connectionError}
                onOpen={() => {
                  setOpenedRoleScope(revealScope);
                  if (roleRevealSeconds > 0) audio?.feedback('reveal');
                }}
                documentBody={renderPrivateRoleDocument}
              />
            ) : controllerMode ? <FollowOnTv /> : (
              <View style={styles.waitingCard}>

                <Text style={styles.readyIcon}>
                  ✓
                </Text>

                <Text style={styles.waitingTitle}>
                  {g.waiting}
                </Text>

                <Text style={styles.paperDescription}>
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
              color={investigation.color.light}
            />
          </View>
        );
    }
  }

  return (
    <InvestigationScreen mode={{
      ROLE_REVEAL: 'reveal', NIGHT: 'night', DAY_RESULTS: 'morning', DISCUSSION: 'discussion',
      VOTING: 'voting', VOTE_RESULTS: 'results', GAME_OVER: 'end',
    }[game.phase] as keyof typeof investigation.phase}
      footer={roleConfirmation}
      overlay={peekScope && peek.visible ? (
        <PrivateRolePeekPreview {...privateCard} victory={victory} details={peekDetails} />
      ) : undefined}>
      <Stack.Screen
        options={{
          gestureEnabled: false,
        }}
      />

        <RoomControls inGame onLeave={() => setConfirmDeparture(true)} leaveLabel={departure.leave} leaveDisabled={!session.room.gameId || savingDeparture}
          roleCard={peekScope ? <PrivateRolePeekTrigger key={peekScope} language={language} peek={peek}
            spokenRole={`${roleInfo.name}. ${help.ability}. ${roleInfo.description} ${help.victory}. ${victory}`} /> : undefined} />
        {confirmDeparture && departureControl}

        {!controllerMode && host && initialHost?.gameId === game.gameId && host.id !== initialHost.playerId && (
          <Text accessibilityLiveRegion="polite" style={styles.description}>{departure.newHost(host.nickname)}</Text>
        )}
        {!controllerMode && session.room.players.filter(player => player.departed).map(player => (
          <Text key={player.id} accessibilityLiveRegion="polite" style={styles.description}>
            {departure.departed(player.nickname)}
          </Text>
        ))}

        {connectionError && (
          <InvestigationNotice message={t.reconnection.offline} tone="warning" />
        )}

        {!connectionError && game.phase !== 'ROLE_REVEAL' && Boolean(privateRole.reportRoles?.length) && (
          <>
            <InvestigationButton label={g.privateReports} variant="outline" onPress={() => setReportsGameId(game.gameId)} />
            {reportsGameId === game.gameId && (
              <InvestigationDialog visible presentation="sheet" title={g.privateReports} closeIcon
                cancelLabel={t.reconnection.dismiss} onDismiss={() => setReportsGameId(null)}>
                {(privateRole.reportRoles ?? []).map(role => (
                  <PrivateNightReportsView
                    key={`${game.gameId}-${role}`}
                    role={role}
                    roomCode={phaseProps.roomCode}
                    sessionToken={phaseProps.sessionToken}
                    gameId={game.gameId}
                  />
                ))}
              </InvestigationDialog>
            )}
          </>
        )}

        {lifeNotice && (
          <View style={styles.statusCard} accessibilityLiveRegion="polite">
            {lifeNotice.revived && (
              <>
                <Text style={styles.label}>{night.revivedTitle}</Text>
                <Text style={styles.paperDescription}>{night.revivedDescription} {roleInfo.name}</Text>
              </>
            )}
            {lifeNotice.revivedSomeone && <Text style={styles.paperDescription}>{night.revivalSuccess}</Text>}
            {lifeNotice.silencerTransformed && (
              <>
                <Text style={styles.label}>{night.silencerTransformedTitle}</Text>
                <Text style={styles.paperDescription}>{night.silencerTransformedDescription}</Text>
              </>
            )}
            {lifeNotice.transformed && (
              <>
                <Text style={styles.label}>{night.mimicTransformedTitle}</Text>
                <Text style={styles.paperDescription}>{night.mimicTransformedDescription} {roleInfo.name}</Text>
                <Text style={styles.paperDescription}>{roleInfo.description}</Text>
              </>
            )}
          </View>
        )}

        {renderPhase()}
        {game.phase === 'ROLE_REVEAL' && roleError?.gameId === game.gameId &&
          <InvestigationErrorDialog title={t.network.error} message={roleError.message}
            dismissLabel={t.reconnection.dismiss} onDismiss={() => setRoleError(undefined)} />}

    </InvestigationScreen>
  );
}

const styles = StyleSheet.create({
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
    color: investigation.color.light,
    textAlign: 'center',
  },

  paperDescription: { color: investigation.color.ink, fontSize: investigation.text.body },
  description: {
    color: investigation.color.light,
    fontSize: 16,
    lineHeight: 25,
    textAlign: 'center',
  },

  statusCard: {
    backgroundColor: investigation.color.paperLight,
    width: '100%',
    borderRadius: 14,
    padding: 16,
    gap: 10,
    alignItems: 'center',
  },

  label: {
    fontSize: 14,
    color: investigation.color.ink,
    fontWeight: '600',
  },

  privateLabel: { color: investigation.color.ink, fontWeight: '700' },

  warning: {
    color: investigation.color.light,
    textAlign: 'center',
    fontSize: 14,
  },

  waitingCard: {
    backgroundColor: investigation.color.paper,
    borderRadius: 24,
    alignItems: 'center',
    padding: 28,
    gap: 20,
  },

  readyIcon: {
    fontSize: 70,
    fontWeight: '800',
    color: investigation.color.active,
  },

  waitingTitle: {
    fontSize: 22,
    color: investigation.color.ink,
    fontWeight: '700',
    textAlign: 'center',
  },

  progressCard: {
    backgroundColor: investigation.color.paper,
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },

  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  playerCount: {
    color: investigation.color.active,
    fontSize: 18,
    fontWeight: '700',
  },

  progressTrack: {
    backgroundColor: investigation.color.paperLight,
    height: 10,
    borderRadius: 10,
    overflow: 'hidden',
  },

  progressFill: {
    backgroundColor: investigation.color.active,
    height: '100%',
    borderRadius: 10,
  },

});
