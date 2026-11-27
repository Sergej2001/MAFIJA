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
import type { InformantReports } from '../../types/night';
import { AppButton } from '../ui/AppButton';

interface Props {
  roomCode: string;
  sessionToken: string;
  gameId: string;
  round?: number;
}

export default function InformantReportsView({ roomCode, sessionToken, gameId, round }: Props) {
  const { language } = useLanguage();
  const { refreshVersion } = useRoom();
  const [reports, setReports] = useState<InformantReports | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [retry, setRetry] = useState(0);
  const night = nightTranslations[language];
  const day = dayTranslations[language];
  const roles = gameTranslations[language].roles;

  useEffect(() => {
    let active = true;

    roomService.getInformantReports(roomCode, sessionToken)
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
  }, [gameId, roomCode, sessionToken, refreshVersion, retry]);

  const visibleReports = reports?.gameId === gameId
    ? reports.reports.filter(report => round === undefined || report.round === round)
    : null;

  if (!visibleReports && error == null) return null;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{night.informantReports}</Text>
      {error != null && (
        <>
          <Text style={styles.detail}>{getDayApiErrorMessage(error, day)}</Text>
          <AppButton title={day.retry} variant="text" onPress={() => setRetry(value => value + 1)} />
        </>
      )}
      {visibleReports?.length === 0 && <Text style={styles.detail}>{night.noInformantReports}</Text>}
      {visibleReports?.map(report => (
        <View key={report.round}>
          <Text style={styles.detail}>{day.day} {report.round} · {report.targetNickname}</Text>
          <Text style={styles.title}>{roles[report.role].icon} {roles[report.role].name}</Text>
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
