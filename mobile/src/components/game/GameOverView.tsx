import { useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

import { Colors } from '../../constants/colors';

import { AppButton } from '../ui/AppButton';

import { useRoom } from '../../stores/RoomContext';

import {
  useLanguage,
} from '../../i18n/LanguageContext';

import {
  rematchService,
} from '../../services/rematchService';

import GameOverResultView from './GameOverResultView';

interface Props {

  roomCode: string;
  gameId: string;

  sessionToken: string;
}

export default function GameOverView({
  roomCode,
  gameId,
  sessionToken,
}: Props) {

  const { session, setSession } = useRoom();

  const { language } = useLanguage();

  const [resetting, setResetting] =
    useState(false);

  const [error, setError] =
    useState(false);

  const isSerbian = language === 'sr';

  const player = session?.room.players.find(
    player => player.id === session.playerId
  );

  const isHost = player?.host === true;

  const finished =
    session?.room.status === 'FINISHED';

  async function returnToLobby() {

    if (!isHost || !finished || resetting) {
      return;
    }

    setResetting(true);

    setError(false);

    try {

      const room =
        await rematchService.resetGame(
          roomCode,
          sessionToken,
          gameId
        );

      setSession(current => {
        if (
          current?.sessionToken !== sessionToken ||
          current.room.code !== roomCode ||
          current.room.gameId !== gameId
        ) return current;

        return { ...current, room };
      });

    } catch (error) {

      console.warn(
        'Unable to reset game',
        error
      );

      setError(true);

    } finally {

      setResetting(false);
    }
  }

  return (

    <View style={styles.container}>

      <View style={styles.rematchCard}>

        <Text style={styles.title}>
          {isSerbian
            ? '🔄 Nova partija'
            : '🔄 Play again'}
        </Text>

        <Text style={styles.description}>

          {isHost

            ? isSerbian
              ? 'Vrati sve igrače u istu sobu i pokreni novu partiju.'
              : 'Return everyone to the same room and start a new game.'

            : isSerbian
              ? 'Sačekaj da host vrati sve igrače u sobu.'
              : 'Wait for the host to return everyone to the lobby.'}

        </Text>

        {isHost && (

          <AppButton

            title={

              resetting

                ? isSerbian
                  ? 'Vraćanje u sobu...'
                  : 'Returning to lobby...'

                : isSerbian
                  ? 'Nazad u sobu'
                  : 'Back to lobby'
            }

            disabled={resetting || !finished}

            onPress={() => {
              void returnToLobby();
            }}
          />
        )}

        {error && (

          <Text style={styles.error}>

            {isSerbian
              ? 'Povratak nije uspeo. Pokušaj ponovo.'
              : 'Unable to return. Try again.'}

          </Text>
        )}

      </View>

      <GameOverResultView
        gameId={gameId}

        roomCode={roomCode}

        sessionToken={sessionToken}
      />

    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    gap: 16,
  },

  rematchCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.gold,
    padding: 18,
    gap: 14,
  },

  title: {
    color: Colors.gold,
    fontSize: 23,
    fontWeight: '800',
    textAlign: 'center',
  },

  description: {
    color: Colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },

  error: {
    color: Colors.error,
    textAlign: 'center',
  },
});