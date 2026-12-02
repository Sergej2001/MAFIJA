import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

import { router } from 'expo-router';

import { investigation } from '../investigation/theme';
import { InvestigationButton } from '../investigation/controls';
import type { DossierStatus } from '../investigation/presentation';
import { InvestigationNotice, PlayerDossierGrid } from '../investigation/dossiers';
import { CaseDocument, CaseFolder, DocumentText, EvidenceStamp, displayFont } from '../investigation/surfaces';

import { useRoom } from '../../stores/RoomContext';
import { useLanguage } from '../../i18n/LanguageContext';

import { gameTranslations } from '../../i18n/gameTranslations';
import { dayTranslations } from '../../i18n/dayTranslations';

import { dayService } from '../../services/dayService';
import { getDayApiErrorMessage } from '../../services/dayApiError';

import type {
  FinalPlayerStatus,
  GameResult,
  Winner,
} from '../../types/day';

const dossierStatus: Record<FinalPlayerStatus, DossierStatus> = {
  SURVIVED: 'active', ELIMINATED: 'eliminated', DEPARTED: 'departed',
};
const finalCopy = {
  sr: { title: 'Otkriveni dosijei', SURVIVED: 'Preživeo', ELIMINATED: 'Eliminisan', DEPARTED: 'Napustio partiju' },
  en: { title: 'Revealed dossiers', SURVIVED: 'Survived', ELIMINATED: 'Eliminated', DEPARTED: 'Left the game' },
};
const teamColors = { MAFIA: investigation.team.mafia, TOWN: investigation.team.town, NEUTRAL: investigation.team.neutral };

interface Props {
  compact?: boolean;
  rematch?: ReactNode;
  roomCode: string;
  gameId: string;
  sessionToken: string;
}

export default function GameOverResultView({
  compact = false,
  rematch,
  roomCode,
  gameId,
  sessionToken,
}: Props) {
  const { session, clearSession, refreshVersion } = useRoom();
  const { language } = useLanguage();

  const d = dayTranslations[language];

  const [loadedResult, setResult] =
    useState<GameResult | null>(null);

  const [error, setError] =
    useState<unknown>(null);

  const [refreshKey, setRefreshKey] =
    useState(0);

  useEffect(() => {
    let active = true;

    async function loadResult() {
      try {
        const data =
          await dayService.getGameResult(
            roomCode,
            sessionToken
          );

        if (!active || data.gameId !== gameId) return;

        setResult(data);
        setError(null);
      } catch (error) {
        if (active) {
          setError(error);
        }
      }
    }

    void loadResult();

    return () => {
      active = false;
    };
  }, [roomCode, sessionToken, gameId, refreshKey, refreshVersion]);

  const winnerInfo: Record<
    Winner,
    {
      title: string;
      description: string;
      color: string;
    }
  > = {
    MAFIA: {
      title: d.mafiaWins,
      description: d.mafiaWinsDescription,
      color: investigation.team.mafia,
    },

    TOWN: {
      title: d.townWins,
      description: d.townWinsDescription,
      color: investigation.team.town,
    },

    JESTER: {
      title: d.jesterWins,
      description: d.jesterWinsDescription,
      color: investigation.team.neutral,
    },

    SERIAL_KILLER: {
      title: d.serialKillerWins,
      description: d.serialKillerWinsDescription,
      color: investigation.team.neutral,
    },

    EXECUTIONER: {
      title: d.executionerWins,
      description: d.executionerWinsDescription,
      color: investigation.team.neutral,
    },

    DRAW: {
      title: d.draw,
      description: d.drawDescription,
      color: investigation.color.secondary,
    },
  };

  const result = loadedResult?.gameId === gameId && session?.room.gameId === gameId
    && session.room.status === 'FINISHED' ? loadedResult : null;
  const copy = finalCopy[language];
  const { roles } = gameTranslations[language];
  const info =
    result ? winnerInfo[result.winner] : null;

  const hasWon =
    result?.winners.some(
      player => player.id === session?.playerId
    ) ?? false;

  function goToMainMenu() {
    clearSession(sessionToken);
    router.replace('/');
  }

  const actions = <>
    {rematch}
    <InvestigationButton label={d.mainMenu} variant="outline" onPress={goToMainMenu} />
  </>;

  return (
    <View style={styles.container}>
      {error != null && <CaseDocument>
        <InvestigationNotice message={getDayApiErrorMessage(error, d)} tone="error" />
        <InvestigationButton label={d.retry} variant="paper" onPress={() => setRefreshKey(previous => previous + 1)} />
      </CaseDocument>}

      {!result || !info ? <>
        <ActivityIndicator size="large" color={investigation.color.light} />
        {actions}
      </> : <>
        {!compact && <CaseFolder>
          <CaseDocument title={d.gameOver}
            stamp={<EvidenceStamp label={language === 'sr' ? 'SLUČAJ ZATVOREN' : 'CASE CLOSED'} />}>
            <Text accessibilityRole="header" style={[styles.winner, { color: info.color }]}>{info.title}</Text>
            <DocumentText>{info.description}</DocumentText>
          </CaseDocument>
        </CaseFolder>}
        {result.winner !== 'DRAW' &&
          <InvestigationNotice message={hasWon ? d.youWon : d.youLost} tone={hasWon ? 'success' : 'info'} />}
        {actions}
        <CaseDocument title={copy.title}>
          <PlayerDossierGrid players={result.playerRoles.map(player => ({
            id: player.id, name: player.nickname, language, status: dossierStatus[player.finalStatus],
            publicStatusLabel: copy[player.finalStatus],
            portraitRole: player.finalRole,
            revealedRole: { name: roles[player.finalRole].name, color: teamColors[player.finalTeam] },
          }))} />
        </CaseDocument>
        {!compact && <CaseDocument title={d.roundsPlayed}><DocumentText>{result.round}</DocumentText></CaseDocument>}
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: investigation.space.lg },
  winner: { fontFamily: displayFont, fontSize: investigation.text.title, fontWeight: '900', textAlign: 'center' },
});
