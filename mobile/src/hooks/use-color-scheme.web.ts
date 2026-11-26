import { useEffect, useState } from 'react';

import {
  useColorScheme as useRNColorScheme,
} from 'react-native';

/**
 * On web, the color scheme must be re-evaluated
 * after client hydration.
 */
export function useColorScheme() {

  const [hasHydrated, setHasHydrated] =
    useState(false);

  useEffect(() => {

    // eslint-disable-next-line react-hooks/set-state-in-effect -- Required for client hydration.
    setHasHydrated(true);

  }, []);

  const colorScheme = useRNColorScheme();

  if (hasHydrated) {
    return colorScheme;
  }

  return 'light';
}