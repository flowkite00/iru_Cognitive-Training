import { usePathname } from 'expo-router';
import { useLayoutEffect, useSyncExternalStore } from 'react';

export type MainBgmPlaybackMode = 'game-start-gate' | 'game-intro' | 'game-play';

type MainBgmPlaybackModeRequest = {
  mode: MainBgmPlaybackMode;
  pathname: string;
};

const requests = new Map<number, MainBgmPlaybackModeRequest>();
const listeners = new Set<() => void>();
let nextRequestId = 1;

export function useMainBgmPlaybackModeRequest(mode: MainBgmPlaybackMode | null) {
  const pathname = usePathname();

  useLayoutEffect(() => {
    if (mode == null) {
      return undefined;
    }

    const requestId = nextRequestId;
    nextRequestId += 1;
    requests.set(requestId, { mode, pathname });
    emitChange();

    return () => {
      requests.delete(requestId);
      emitChange();
    };
  }, [mode, pathname]);
}

export function useMainBgmPlaybackMode(pathname: string) {
  return useSyncExternalStore(
    subscribe,
    () => getSnapshot(pathname),
    () => getSnapshot(pathname),
  );
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(pathname: string): MainBgmPlaybackMode | 'route' {
  const requestedModes = Array.from(requests.values())
    .filter((request) => request.pathname === pathname)
    .map((request) => request.mode);

  if (requestedModes.includes('game-start-gate')) {
    return 'game-start-gate';
  }

  if (requestedModes.includes('game-play')) {
    return 'game-play';
  }

  if (requestedModes.includes('game-intro')) {
    return 'game-intro';
  }

  return 'route';
}

function emitChange() {
  listeners.forEach((listener) => listener());
}
