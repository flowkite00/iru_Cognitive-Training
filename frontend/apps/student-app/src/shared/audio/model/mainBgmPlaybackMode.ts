import { useEffect, useSyncExternalStore } from 'react';

export type MainBgmPlaybackMode = 'game-intro' | 'game-play';

const requests = new Map<number, MainBgmPlaybackMode>();
const listeners = new Set<() => void>();
let nextRequestId = 1;

export function useMainBgmPlaybackModeRequest(mode: MainBgmPlaybackMode) {
  useEffect(() => {
    const requestId = nextRequestId;
    nextRequestId += 1;
    requests.set(requestId, mode);
    emitChange();

    return () => {
      requests.delete(requestId);
      emitChange();
    };
  }, [mode]);
}

export function useMainBgmPlaybackMode() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): MainBgmPlaybackMode | 'route' {
  const modes = Array.from(requests.values());

  if (modes.includes('game-play')) {
    return 'game-play';
  }

  if (modes.includes('game-intro')) {
    return 'game-intro';
  }

  return 'route';
}

function emitChange() {
  listeners.forEach((listener) => listener());
}
