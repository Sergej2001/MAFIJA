import { SymbolView } from 'expo-symbols';
import type { SymbolViewProps } from 'expo-symbols';

const symbols = {
  archive: { ios: 'folder', android: 'folder_open', web: 'folder_open' },
  book: { ios: 'book', android: 'menu_book', web: 'menu_book' },
  departure: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  warning: { ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' },
  tv: { ios: 'tv', android: 'tv', web: 'tv' },
  more: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  volume: { ios: 'speaker.wave.2', android: 'volume_up', web: 'volume_up' },
} as const satisfies Record<string, SymbolViewProps['name']>;

export function InvestigationIcon({ name, color, size = 22 }: { name: keyof typeof symbols; color: string; size?: number }) {
  return <SymbolView name={symbols[name]} size={size} weight="regular" tintColor={color} aria-hidden />;
}
