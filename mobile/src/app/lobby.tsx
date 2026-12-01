import { CinemaHostPanel } from '../components/cinema/CinemaHostPanel';
import { RoomAudioPanel } from '../audio/RoomAudioPanel';
import { useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  Share,
} from 'react-native';

import { useRouter, Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors } from '../constants/colors';
import { AppButton } from '../components/ui/AppButton';
import { CustomPhaseForm } from '../components/ui/CustomPhaseForm';
import { CustomRulesForm } from '../components/ui/CustomRulesForm';
import { LobbySettingsEditor } from '../components/ui/LobbySettingsEditor';
import { useRoom } from '../stores/RoomContext';
import { useLanguage } from '../i18n/LanguageContext';
import { gameTranslations } from '../i18n/gameTranslations';
import { customRoomTranslations, modeLabelKeys } from '../i18n/customRoomTranslations';

import {
  ApiError,
  roomService,
} from '../services/roomService';

import { getApiErrorMessage, getCustomApiErrorMessage } from '../services/apiError';
import { canEditRoomSettings, defaultCustomRules, validateCustomRules } from '../services/roomSettings';
import type { RoomSession } from '../types/room';

export default function LobbyScreen() {
  const { session } = useRoom();
  if (!session) return <Redirect href="/" />;
  if (session.room.status !== 'WAITING') return <Redirect href="/game" />;
  return <WaitingLobby key={`${session.room.id}:${session.playerId}`} session={session} />;
}

function WaitingLobby({ session }: { session: RoomSession }) {
  const router = useRouter();

  const {
    clearSession,
    refreshRoom,
    connectionError,
  } = useRoom();

  const { t, language } = useLanguage();

  const g = gameTranslations[language];

  const [leaving, setLeaving] =
    useState(false);

  const [starting, setStarting] =
    useState(false);

  const [editing, setEditing] = useState(false);

  const {
    room,
    playerId,
    sessionToken,
  } = session;

  const custom = customRoomTranslations[language];
  const isHost = canEditRoomSettings(room, playerId);
  const customRules = room.settings.gameMode === 'CUSTOM'
    ? room.settings.customRules ?? defaultCustomRules()
    : undefined;
  const startIssue = customRules && validateCustomRules(customRules, room.players.length);
  const canStart = isHost && room.players.length >= 4 && !startIssue &&
    !connectionError && !leaving && !starting && !editing;

  const emptySlots = Math.max(
    0,
    room.settings.maxPlayers -
      room.players.length
  );

  async function shareRoomCode() {

    try {
      await Share.share({
        message: `MAFIJA — ${room.code}`,
      });
    } catch {
      Alert.alert(
        t.network.error,
        t.network.serverError
      );
    }
  }

  function returnHome() {

    clearSession(sessionToken);
    router.replace('/');
  }

  async function startGame() {

    if (!canStart) return;

    setStarting(true);

    try {

      await roomService.startGame(room.code, sessionToken);
      refreshRoom();

    } catch (error) {

      const message =
        getCustomApiErrorMessage(error, language) ?? (error instanceof ApiError &&
        error.status === 403
          ? g.hostOnly
          : error instanceof ApiError &&
              error.status === 409
            ? g.startError
            : getApiErrorMessage(
                error,
                t.network
              ));

      Alert.alert(
        t.network.error,
        message
      );

    } finally {

      setStarting(false);
    }
  }

  async function leaveRoom() {

    if (leaving || starting || editing) return;

    setLeaving(true);

    try {

      await roomService.leaveRoom(
        room.code,
        sessionToken
      );

      returnHome();

    } catch (error) {

      if (
        error instanceof ApiError &&
        (error.status === 404 ||
          error.status === 401)
      ) {
        returnHome();
        return;
      }

      Alert.alert(
        t.network.error,
        getApiErrorMessage(
          error,
          t.network
        )
      );

    } finally {

      setLeaving(false);
    }
  }

  function handleLeaveRoom() {

    if (leaving || starting || editing) return;

    Alert.alert(
      t.lobby.leaveTitle,

      isHost
        ? t.lobby.leaveHostConfirmation
        : t.lobby.leaveConfirmation,

      [
        {
          text: t.lobby.cancel,
          style: 'cancel',
        },

        {
          text: t.lobby.leave,
          style: 'destructive',
          onPress: () => {
            void leaveRoom();
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView style={styles.container}>

      <ScrollView
        contentContainerStyle={styles.content}
      >

        <Text style={styles.title}>
          {t.lobby.title}
        </Text>

        <RoomAudioPanel />
        <CinemaHostPanel />

        {connectionError && (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {t.reconnection.offline}
          </Text>
        )}

        <View style={styles.codeCard}>

          <Text style={styles.label}>
            {t.lobby.roomCode}
          </Text>

          <Text style={styles.roomCode}>
            {room.code}
          </Text>

          <Text style={styles.description}>
            {t.lobby.shareCode}
          </Text>

          <AppButton
            title={t.lobby.share}
            variant="text"
            onPress={shareRoomCode}
            disabled={leaving || starting}
          />

        </View>

        <View style={styles.sectionHeader}>

          <Text style={styles.sectionTitle}>
            {t.lobby.players}
          </Text>

          <Text style={styles.playerCount}>
            {room.players.length}/
            {room.settings.maxPlayers}
          </Text>

        </View>

        <View style={styles.playerList}>

          {room.players.map((player) => (

            <View
              key={player.id}
              style={[
                styles.playerCard,
                player.id === playerId &&
                  styles.currentPlayerCard,
              ]}
            >

              <View style={styles.avatar}>

                <Text style={styles.avatarText}>
                  {player.host
                    ? '♛'
                    : player.nickname
                        .charAt(0)
                        .toUpperCase()}
                </Text>

              </View>

              <View style={styles.playerInfo}>

                <Text style={styles.playerName}>
                  {player.nickname}

                  {player.id === playerId
                    ? ` (${t.lobby.you})`
                    : ''}
                </Text>

                {player.host && (
                  <Text style={styles.hostLabel}>
                    {t.lobby.host}
                  </Text>
                )}

              </View>

              <Text style={styles.joined}>
                ✓
              </Text>

            </View>

          ))}

          {Array.from(
            { length: emptySlots },
            (_, index) => (

              <View
                key={`empty-${index}`}
                style={styles.emptyCard}
              >

                <Text style={styles.emptyIcon}>
                  +
                </Text>

                <Text style={styles.emptyText}>
                  {t.lobby.emptySlot}
                </Text>

              </View>

            )
          )}

        </View>

        <View style={styles.settingsCard}>

          <Text style={styles.description}>
            {t.lobby.gameMode}:{' '}
            {t.createRoom[modeLabelKeys[room.settings.gameMode]]}
          </Text>

          {customRules ? (!editing && (
            <>
              <CustomPhaseForm options={customRules} discussionTime={room.settings.discussionTime} />
              <CustomRulesForm rules={customRules} capacity={room.settings.maxPlayers} />
            </>
          )) : (
            <Text style={styles.description}>
              {t.lobby.discussion}{' '}{room.settings.discussionTime}{' '}{t.createRoom.seconds}
            </Text>
          )}
          {startIssue && (
            <Text style={styles.error} accessibilityLiveRegion="polite">{custom.errors[startIssue]}</Text>
          )}
        </View>

        {isHost && (editing ? (
          <LobbySettingsEditor
            room={room}
            sessionToken={sessionToken}
            offline={connectionError}
            onCancel={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              refreshRoom();
            }}
          />
        ) : (
          <AppButton
            title={custom.edit}
            variant="text"
            disabled={leaving || starting || connectionError}
            onPress={() => setEditing(true)}
          />
        ))}

        {isHost ? (

          <>

            <AppButton
              title={
                starting
                  ? g.starting
                  : t.lobby.startGame
              }
              disabled={!canStart}
              onPress={startGame}
            />

            {room.players.length < 4 && !customRules && (
              <Text style={styles.waitingText}>
                {t.lobby.minPlayers}
              </Text>
            )}

          </>

        ) : (

          <Text style={styles.waitingText}>
            {t.lobby.waitingForHost}
          </Text>

        )}

        <AppButton
          title={
            leaving
              ? t.lobby.leaving
              : t.lobby.leave
          }
          variant="text"
          onPress={handleLeaveRoom}
          disabled={leaving || starting || editing}
        />

      </ScrollView>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  content: {
    padding: 24,
    gap: 20,
    flexGrow: 1,
  },

  title: {
    fontSize: 32,
    fontWeight: '800',
    color: Colors.gold,
    textAlign: 'center',
  },

  codeCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },

  label: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontWeight: '600',
  },

  roomCode: {
    color: Colors.gold,
    fontSize: 42,
    fontWeight: '900',
    letterSpacing: 6,
  },

  description: {
    fontSize: 15,
    color: Colors.textSecondary,
    lineHeight: 22,
  },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
  },

  playerCount: {
    color: Colors.success,
    fontWeight: '700',
    fontSize: 18,
  },

  playerList: {
    gap: 10,
  },

  playerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },

  currentPlayerCard: {
    borderColor: Colors.gold,
  },

  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
  },

  avatarText: {
    color: Colors.gold,
    fontSize: 22,
    fontWeight: '800',
  },

  playerInfo: {
    flex: 1,
  },

  playerName: {
    fontSize: 16,
    color: Colors.text,
    fontWeight: '600',
  },

  hostLabel: {
    fontSize: 12,
    color: Colors.gold,
    marginTop: 4,
  },

  joined: {
    color: Colors.success,
    fontSize: 22,
  },

  emptyCard: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    borderRadius: 14,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },

  emptyIcon: {
    fontSize: 24,
    color: Colors.textSecondary,
  },

  emptyText: {
    fontSize: 15,
    color: Colors.textSecondary,
    opacity: 0.6,
  },

  settingsCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 16,
    gap: 8,
  },

  waitingText: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  error: {
    color: Colors.error,
    textAlign: 'center',
    fontSize: 14,
  },
});
