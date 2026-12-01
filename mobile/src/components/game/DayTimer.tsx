import { PhaseTimer } from '../investigation/dossiers';

type Props = {
  compact?: boolean;
  label: string;
  remainingSeconds: number;
  totalSeconds: number;
};

export default function DayTimer({ compact, label, remainingSeconds, totalSeconds }: Props) {
  return <PhaseTimer label={label} seconds={remainingSeconds}
    totalSeconds={compact ? undefined : totalSeconds} compact={compact} warning={remainingSeconds <= 5} />;
}
