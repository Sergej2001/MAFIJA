import { SymbolView } from 'expo-symbols';
import type { SymbolViewProps } from 'expo-symbols';

const symbols = {
  tv: { ios: 'tv', android: 'tv', web: 'tv' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  volume: { ios: 'speaker.wave.2', android: 'volume_up', web: 'volume_up' },
} as const satisfies Record<string, SymbolViewProps['name']>;

export function InvestigationIcon({ name, color }: { name: keyof typeof symbols; color: string }) {
  return <SymbolView name={symbols[name]} size={22} weight="regular" tintColor={color} aria-hidden />;
}
