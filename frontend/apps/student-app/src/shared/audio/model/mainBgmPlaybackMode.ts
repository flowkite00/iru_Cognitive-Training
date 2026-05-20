import { usePathname } from 'expo-router';
import { useLayoutEffect, useSyncExternalStore } from 'react';

import { requestMainBgmMute } from './mainBgmRuntime';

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
    const releaseMuteRequest = shouldMuteBgmForMode(mode) ? requestMainBgmMute() : null;
    emitChange();

    return () => {
      releaseMuteRequest?.();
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
  const currentRouteModes = Array.from(requests.values())
    .filter((request) => request.pathname === pathname)
    .map((request) => request.mode);
  const allRequestedModes = Array.from(requests.values()).map((request) => request.mode);

  if (allRequestedModes.includes('game-start-gate')) {
    return 'game-start-gate';
  }

  if (allRequestedModes.includes('game-play')) {
    return 'game-play';
  }

  if (currentRouteModes.includes('game-intro')) {
    return 'game-intro';
  }

  return 'route';
}

function emitChange() {
  listeners.forEach((listener) => listener());
}

function shouldMuteBgmForMode(mode: MainBgmPlaybackMode) {
  return mode === 'game-start-gate' || mode === 'game-play';
}
