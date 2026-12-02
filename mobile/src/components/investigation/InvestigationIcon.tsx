import { SymbolView } from 'expo-symbols';
import type { SymbolViewProps } from 'expo-symbols';

const symbols = {
  departure: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  warning: { ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' },
  tv: { ios: 'tv', android: 'tv', web: 'tv' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  volume: { ios: 'speaker.wave.2', android: 'volume_up', web: 'volume_up' },
} as const satisfies Record<string, SymbolViewProps['name']>;

export function InvestigationIcon({ name, color, size = 22 }: { name: keyof typeof symbols; color: string; size?: number }) {
  return <SymbolView name={symbols[name]} size={size} weight="regular" tintColor={color} aria-hidden />;
}
