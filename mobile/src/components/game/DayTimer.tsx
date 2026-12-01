import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';

interface Props {
  compact?: boolean;
  label: string;
  remainingSeconds: number;
  totalSeconds: number;
}

export default function DayTimer({
  compact = false,
  label,
  remainingSeconds,
  totalSeconds,
}: Props) {
  const seconds = Math.max(0, remainingSeconds);

  const minutes = Math.floor(seconds / 60);

  const formattedTime =
    `${String(minutes).padStart(2, '0')}:` +
    `${String(seconds % 60).padStart(2, '0')}`;

  const progress = Math.min(
    100,
    Math.max(
      0,
      (seconds / Math.max(1, totalSeconds)) * 100
    )
  );

  const warning = seconds <= 5;

  if (compact) return <Text style={[styles.compact, warning && styles.warning]}>{label} · {formattedTime}</Text>;

  return (
    <View style={styles.card}>
      <Text style={styles.label}>
        {label}
      </Text>

      <Text
        style={[
          styles.timer,
          warning && styles.warning,
        ]}
      >
        {formattedTime}
      </Text>

      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${progress}%` },
            warning && styles.warningFill,
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  compact: { color: Colors.gold, textAlign: 'center', fontSize: 16, fontWeight: '700' },
  card: {
    backgroundColor: Colors.surface,
    padding: 22,
    borderRadius: 20,
    gap: 12,
    alignItems: 'center',
  },

  label: {
    color: Colors.textSecondary,
    fontSize: 15,
  },

  timer: {
    color: Colors.gold,
    fontSize: 48,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },

  warning: {
    color: Colors.error,
  },

  track: {
    width: '100%',
    height: 10,
    backgroundColor: Colors.surfaceLight,
    borderRadius: 10,
    overflow: 'hidden',
  },

  fill: {
    height: '100%',
    backgroundColor: Colors.gold,
    borderRadius: 10,
  },

  warningFill: {
    backgroundColor: Colors.error,
  },
});