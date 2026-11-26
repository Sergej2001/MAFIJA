import {
  useEffect,
  useState,
} from 'react';

import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

import { Colors } from '../../constants/colors';

import { AppButton } from '../ui/AppButton';

import { useRoom } from '../../stores/RoomContext';

import { useLanguage } from '../../i18n/LanguageContext';

import { nightTranslations } from '../../i18n/nightTranslations';

import {
  ApiError,
  roomService,
} from '../../services/roomService';

import { getApiErrorMessage } from '../../services/apiError';

import type {
  NightResult,
  InvestigationResult,
} from '../../types/night';

import type { Role } from '../../types/game';

interface Props {
  roomCode: string;
  sessionToken: string;
  role: Role;
}

export default function DayResultsView({
  roomCode,
  sessionToken,
  role,
}: Props) {

  const { session } = useRoom();

  const { language, t } = useLanguage();

  const n = nightTranslations[language];

  const [result, setResult] =
    useState<NightResult | null>(null);

  const [
    investigation,
    setInvestigation,
  ] = useState<InvestigationResult | null>(
    null
  );

  const [error, setError] =
    useState<string | null>(null);

  const [refreshKey, setRefreshKey] =
    useState(0);

  useEffect(() => {

    let active = true;

    async function loadResults() {

      try {

        const data =
          await roomService.getNightResult(
            roomCode,
            sessionToken
          );

        if (!active) return;

        setResult(data);

        setError(null);

        if (role === 'DETECTIVE') {

          try {

            const privateResult =
              await roomService.getInvestigation(
                roomCode,
                sessionToken
              );

            if (active) {

              setInvestigation(
                privateResult
              );
            }

          } catch (error) {

            if (
              !(
                error instanceof ApiError &&
                error.status === 404
              )
            ) {
              throw error;
            }

            if (active) {

              setInvestigation(null);
            }
          }
        }

      } catch (error) {

        if (active) {

          setError(
            getApiErrorMessage(
              error,
              t.network
            )
          );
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
    role,
    refreshKey,
    t.network,
  ]);

  return (

    <View style={styles.container}>

      <Text style={styles.title}>
        {n.day.toUpperCase()} {result?.round ?? ''}
      </Text>

      <Text style={styles.sun}>
        ☀️
      </Text>

      <Text style={styles.heading}>
        {n.cityWakes}
      </Text>

      {error && (

        <View style={styles.card}>

          <Text style={styles.error}>
            {error}
          </Text>

          <AppButton
            title={n.retry}
            onPress={() =>
              setRefreshKey(
                previous => previous + 1
              )
            }
          />

        </View>
      )}

      {!result && !error && (

        <ActivityIndicator
          size="large"
          color={Colors.gold}
        />

      )}

      {result && (

        <>

          <View style={styles.card}>

            {result.eliminatedPlayers.length
              === 0 ? (

              <>

                <Text style={styles.resultIcon}>
                  ✓
                </Text>

                <Text style={styles.description}>
                  {n.nobodyEliminated}
                </Text>

              </>

            ) : (

              <>

                <Text style={styles.resultIcon}>
                  🕯️
                </Text>

                <Text style={styles.description}>
                  {n.eliminatedPlayers}
                </Text>

                {result.eliminatedPlayers.map(
                  player => (

                    <Text
                      key={player.id}
                      style={styles.playerName}
                    >
                      {player.nickname}
                    </Text>
                  )
                )}

              </>

            )}

          </View>

          {result.silencedPlayer && (

            <View style={styles.card}>

              <Text style={styles.resultIcon}>
                🤫
              </Text>

              <Text style={styles.playerName}>
                {result.silencedPlayer.nickname}
              </Text>

              <Text style={styles.warning}>

                {result.silencedPlayer.id
                  === session?.playerId
                  ? n.youAreSilenced
                  : n.silenced}

              </Text>

            </View>

          )}

          {investigation && (

            <View
              style={[
                styles.card,
                {
                  borderColor:
                    Colors.civilian,
                },
              ]}
            >

              <Text style={styles.resultIcon}>
                🔎
              </Text>

              <Text style={styles.heading}>
                {n.investigation}
              </Text>

              <Text style={styles.playerName}>
                {investigation.targetNickname}
              </Text>

              <Text
                style={[
                  styles.description,
                  {
                    color:
                      investigation.mafia
                        ? Colors.mafia
                        : Colors.success,
                  },
                ]}
              >
                {investigation.mafia
                  ? n.isMafia
                  : n.isNotMafia}
              </Text>

            </View>

          )}

          <Text style={styles.description}>
            {n.waitingForDiscussion}
          </Text>

        </>

      )}

    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    gap: 24,
  },

  title: {
    fontSize: 32,
    fontWeight: '900',
    color: Colors.gold,
    textAlign: 'center',
  },

  sun: {
    fontSize: 90,
    textAlign: 'center',
  },

  heading: {
    fontSize: 25,
    fontWeight: '800',
    color: Colors.text,
    textAlign: 'center',
  },

  card: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 24,
    alignItems: 'center',
    gap: 15,
  },

  resultIcon: {
    fontSize: 48,
    color: Colors.success,
  },

  description: {
    fontSize: 16,
    color: Colors.textSecondary,
    lineHeight: 25,
    textAlign: 'center',
  },

  playerName: {
    color: Colors.text,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },

  warning: {
    color: Colors.gold,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },

  error: {
    color: Colors.error,
    fontSize: 14,
    textAlign: 'center',
  },
});