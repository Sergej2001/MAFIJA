import { useEffect } from 'react';

import {
  router,
  usePathname,
  useRootNavigationState,
} from 'expo-router';

import { useRoom } from '../../stores/RoomContext';

export default function SessionResume() {

  const { session } = useRoom();

  const pathname = usePathname();

  const navigationState =
    useRootNavigationState();

  const navigationKey =
    navigationState?.key;

  const roomStatus =
    session?.room.status;

  useEffect(() => {

    if (!navigationKey) {

      return;
    }

    if (!roomStatus) {

      return;
    }

    if (pathname !== '/') {

      return;
    }

    if (roomStatus === 'WAITING') {

      router.replace('/lobby');

      return;
    }

    router.replace('/game');

  }, [
    navigationKey,
    pathname,
    roomStatus,
  ]);

  return null;
}