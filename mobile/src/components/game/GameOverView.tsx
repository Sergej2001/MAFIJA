import FollowOnTv from './FollowOnTv';
import { useState } from 'react';

import {
  View,
  StyleSheet,
} from 'react-native';

import { InvestigationButton } from '../investigation/controls';
import { InvestigationNotice } from '../investigation/dossiers';
import { CaseDocument, DocumentText } from '../investigation/surfaces';

import { useRoom } from '../../stores/RoomContext';

import {
  useLanguage,
} from '../../i18n/LanguageContext';

import {
  rematchService,
} from '../../services/rematchService';

import GameOverResultView from './GameOverResultView';

interface Props {
  controllerMode?: boolean;

  roomCode: string;
  gameId: string;

  sessionToken: string;
}

export default function GameOverView({
  controllerMode = false,
  roomCode,
  gameId,
  sessionToken,
}: Props) {

  const { session, refreshRoom } = useRoom();

  const { language } = useLanguage();

  const [resetting, setResetting] =
    useState(false);

  const [error, setError] =
    useState(false);

  const isSerbian = language === 'sr';

  const player = session?.room.players.find(
    player => player.id === session.playerId
  );

  const isHost = player?.host === true && !player.departed;

  const finished =
    session?.room.status === 'FINISHED';

  async function returnToLobby() {

    if (!isHost || !finished || resetting) {
      return;
    }

    setResetting(true);

    setError(false);

    try {

      await rematchService.resetGame(roomCode, sessionToken, gameId);
      refreshRoom();

    } catch {
      setError(true);

    } finally {

      setResetting(false);
    }
  }

  return (
    <View style={styles.container}>
      {controllerMode && <FollowOnTv />}
      <GameOverResultView compact={controllerMode} gameId={gameId} roomCode={roomCode} sessionToken={sessionToken}
        rematch={<CaseDocument title={isSerbian ? 'Nova partija' : 'Play again'}>
        <DocumentText>
          {isHost
            ? isSerbian ? 'Vrati sve igrače u istu sobu i pokreni novu partiju.' : 'Return everyone to the same room and start a new game.'
            : isSerbian ? 'Sačekaj da domaćin vrati sve igrače u sobu.' : 'Wait for the host to return everyone to the lobby.'}
        </DocumentText>
        {isHost && <InvestigationButton label={isSerbian ? 'Nazad u sobu' : 'Back to lobby'}
          loading={resetting} disabled={!finished} onPress={() => void returnToLobby()} />}
        {error && <InvestigationNotice tone="error"
          message={isSerbian ? 'Povratak nije uspeo. Pokušaj ponovo.' : 'Unable to return. Try again.'} />}
      </CaseDocument>} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16 },
});
