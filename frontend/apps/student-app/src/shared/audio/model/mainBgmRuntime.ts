import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useLayoutEffect } from 'react';

import mainBgmSource from '@/assets/sounds/bgm/paper-moon-garden.mp3';

import { stopAndRemoveAudioPlayer } from './stopAndRemoveAudioPlayer';

const MAIN_BGM_VOLUME = 0.35;
const PLAYBACK_START_DELAY_MS = 0;
const MAIN_BGM_GLOBAL_KEY = '__studentAppMainBgmRuntime';

type MainBgmRuntimeState = {
  isAppActive: boolean;
  muteReasons: Set<string>;
  playbackTimer: ReturnType<typeof setTimeout> | null;
  player: AudioPlayer | null;
};

export function startMainBgmRuntime() {
  const state = getMainBgmRuntimeState();

  state.isAppActive = true;
  syncMainBgmRuntime();
}

export function releaseMainBgmRuntime() {
  const state = getMainBgmRuntimeState();
  const player = state.player;

  clearMainBgmPlaybackTimer();
  state.player = null;
  state.muteReasons.clear();
  stopAndRemoveAudioPlayer(player);
}

export function setMainBgmAppActive(isAppActive: boolean) {
  const state = getMainBgmRuntimeState();

  state.isAppActive = isAppActive;
  syncMainBgmRuntime();
}

export function setMainBgmMuted(reason: string, isMuted: boolean) {
  const state = getMainBgmRuntimeState();

  if (isMuted) {
    state.muteReasons.add(reason);
  } else {
    state.muteReasons.delete(reason);
  }

  syncMainBgmRuntime();
}

export function useMainBgmMute(reason: string, isMuted: boolean) {
  useLayoutEffect(() => {
    setMainBgmMuted(reason, isMuted);

    return () => {
      setMainBgmMuted(reason, false);
    };
  }, [isMuted, reason]);
}

function syncMainBgmRuntime() {
  const state = getMainBgmRuntimeState();

  if (!state.isAppActive || state.muteReasons.size > 0) {
    pauseMainBgmPlayer();
    return;
  }

  playMainBgmPlayer();
}

function getOrCreateMainBgmPlayer() {
  const state = getMainBgmRuntimeState();

  if (state.player) {
    return state.player;
  }

  const audioPlayer = createAudioPlayer(mainBgmSource, {
    downloadFirst: true,
    keepAudioSessionActive: true,
  });

  audioPlayer.loop = true;
  audioPlayer.volume = MAIN_BGM_VOLUME;
  state.player = audioPlayer;

  return audioPlayer;
}

function playMainBgmPlayer() {
  const state = getMainBgmRuntimeState();
  const player = getOrCreateMainBgmPlayer();

  clearMainBgmPlaybackTimer();
  state.playbackTimer = setTimeout(() => {
    safelyRunBgmAction(() => {
      player.volume = MAIN_BGM_VOLUME;
    });
    safelyRunBgmAction(() => {
      player.play();
    });
    state.playbackTimer = null;
  }, PLAYBACK_START_DELAY_MS);
}

function pauseMainBgmPlayer() {
  const state = getMainBgmRuntimeState();

  if (!state.player) {
    return;
  }

  clearMainBgmPlaybackTimer();
  safelyRunBgmAction(() => {
    state.player?.pause();
  });
  safelyRunBgmAction(() => {
    if (state.player) {
      state.player.volume = 0;
    }
  });
}

function clearMainBgmPlaybackTimer() {
  const state = getMainBgmRuntimeState();

  if (state.playbackTimer == null) {
    return;
  }

  clearTimeout(state.playbackTimer);
  state.playbackTimer = null;
}

function getMainBgmRuntimeState() {
  const globalScope = globalThis as typeof globalThis & {
    [MAIN_BGM_GLOBAL_KEY]?: MainBgmRuntimeState;
  };

  globalScope[MAIN_BGM_GLOBAL_KEY] ??= {
    isAppActive: true,
    muteReasons: new Set<string>(),
    playbackTimer: null,
    player: null,
  };

  return globalScope[MAIN_BGM_GLOBAL_KEY];
}

function safelyRunBgmAction(action: () => void) {
  try {
    action();
  } catch {
    // A previous BGM player can be disposed while React remounts the root during app resume.
  }
}
