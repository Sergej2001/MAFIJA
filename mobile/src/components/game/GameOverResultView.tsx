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
  GameResult,
  Winner,
} from '../../types/day';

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

  const [result, setResult] =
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

  const info =
    result ? winnerInfo[result.winner] : null;

  const hasWon =
    result?.winners.some(
      player => player.id === session?.playerId
    ) ?? false;

  const roster = session?.room.gameId === gameId ? session.room.players : [];
  function statusFor(playerId: string): DossierStatus {
    const player = roster.find(entry => entry.id === playerId);
    return player?.departed ? 'departed' : player?.alive === false ? 'eliminated' : 'active';
  }

  function goToMainMenu() {
    clearSession(sessionToken);
    router.replace('/');
  }

  return (
    <View style={styles.container}>
      {error != null && <CaseDocument>
        <InvestigationNotice message={getDayApiErrorMessage(error, d)} tone="error" />
        <InvestigationButton label={d.retry} variant="paper" onPress={() => setRefreshKey(previous => previous + 1)} />
      </CaseDocument>}

      {!result || !info ? <ActivityIndicator size="large" color={investigation.color.light} /> : <>
        {!compact && <CaseFolder>
          <CaseDocument title={d.gameOver}
            stamp={<EvidenceStamp label={language === 'sr' ? 'SLUČAJ ZATVOREN' : 'CASE CLOSED'} />}>
            <Text accessibilityRole="header" style={[styles.winner, { color: info.color }]}>{info.title}</Text>
            <DocumentText>{info.description}</DocumentText>
          </CaseDocument>
        </CaseFolder>}
        {result.winner !== 'DRAW' &&
          <InvestigationNotice message={hasWon ? d.youWon : d.youLost} tone={hasWon ? 'success' : 'info'} />}
        {!compact && result.winners.length > 0 && <CaseDocument title={d.winners}>
          <PlayerDossierGrid players={result.winners.map(player => ({
            id: player.id, name: player.nickname, language, status: statusFor(player.id), detail: info.title,
          }))} />
        </CaseDocument>}
        {result.playerRoles?.length > 0 && <CaseDocument title={d.playerRoles}>
          <PlayerDossierGrid players={result.playerRoles.map(player => {
            const roles = gameTranslations[language].roles;
            return {
              id: player.id, name: player.nickname, language, status: statusFor(player.id),
              detail: `${d.initialRole} · ${roles[player.initialRole].name} / ${d.finalRole} · ${roles[player.finalRole].name}`,
            };
          })} />
        </CaseDocument>}
        {!compact && <CaseDocument title={d.roundsPlayed}><DocumentText>{result.round}</DocumentText></CaseDocument>}
      </>}
      {rematch}
      <InvestigationButton label={d.mainMenu} variant="outline" onPress={goToMainMenu} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: investigation.space.lg },
  winner: { fontFamily: displayFont, fontSize: investigation.text.title, fontWeight: '900', textAlign: 'center' },
});
