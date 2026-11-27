import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors } from '../../constants/colors';
import { dayTranslations } from '../../i18n/dayTranslations';
import { gameTranslations } from '../../i18n/gameTranslations';
import { useLanguage } from '../../i18n/LanguageContext';
import { nightTranslations } from '../../i18n/nightTranslations';
import { getDayApiErrorMessage } from '../../services/dayApiError';
import { roomService } from '../../services/roomService';
import { useRoom } from '../../stores/RoomContext';
import { publishedReportRound, visiblePrivateNightReports } from '../../services/privateNightReports';
import type { InformantReport, InvestigationResult, JournalistReport, PrivateNightReports } from '../../types/night';
import { AppButton } from '../ui/AppButton';

interface Props {
  roomCode: string;
  sessionToken: string;
  gameId: string;
  round?: number;
  role: 'INFORMANT' | 'JOURNALIST' | 'DETECTIVE';
}

export default function PrivateNightReportsView({ roomCode, sessionToken, gameId, round, role }: Props) {
  const { language } = useLanguage();
  const { refreshVersion, game } = useRoom();
  const [reports, setReports] = useState<PrivateNightReports<InformantReport | JournalistReport | Omit<InvestigationResult, 'gameId'>> | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [retry, setRetry] = useState(0);
  const night = nightTranslations[language];
  const day = dayTranslations[language];
  const roles = gameTranslations[language].roles;

  // Once published, a round's reports stay available for the rest of the game.
  const publishedRound = publishedReportRound(game, gameId);

  useEffect(() => {
    let active = true;

    const loadReports = {
      INFORMANT: roomService.getInformantReports,
      JOURNALIST: roomService.getJournalistReports,
      DETECTIVE: roomService.getDetectiveReports,
    }[role];
    loadReports(roomCode, sessionToken)
      .then(response => {
        if (active && response.gameId === gameId) {
          setReports(response);
          setError(null);
        }
      })
      .catch(error => {
        if (active) setError(error);
      });

    return () => {
      active = false;
    };
  }, [gameId, roomCode, sessionToken, refreshVersion, retry, role, publishedRound]);

  const visibleReports = visiblePrivateNightReports(reports, gameId, round);

  if (!visibleReports && error == null) return null;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{{ INFORMANT: night.informantReports, JOURNALIST: night.journalistReports, DETECTIVE: night.investigation }[role]}</Text>
      {error != null && (
        <>
          <Text style={styles.detail}>{getDayApiErrorMessage(error, day)}</Text>
          <AppButton title={day.retry} variant="text" onPress={() => setRetry(value => value + 1)} />
        </>
      )}
      {visibleReports?.length === 0 && <Text style={styles.detail}>{night.noPrivateReports}</Text>}
      {visibleReports?.map(report => (
        <View key={report.round}>
          {'sameTeam' in report ? (
            <>
              <Text style={styles.detail}>
                {day.day} {report.round} · {report.first.nickname} / {report.second.nickname}
              </Text>
              <Text style={styles.title}>{report.sameTeam ? night.sameTeam : night.differentTeams}</Text>
            </>
          ) : (
            <>
              <Text style={styles.detail}>{day.day} {report.round} · {report.targetNickname}</Text>
              <Text style={styles.title}>
                {'mafia' in report ? (report.mafia ? night.isMafia : night.isNotMafia) :
                  `${roles[report.role].icon} ${roles[report.role].name}`}
              </Text>
            </>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  title: {
    color: Colors.gold,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  detail: {
    color: Colors.text,
    fontSize: 15,
    textAlign: 'center',
  },
});
