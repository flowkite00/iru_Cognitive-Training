import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

import mainBgmSource from '@/assets/sounds/bgm/paper-moon-garden.mp3';

import { stopAndRemoveAudioPlayer } from './stopAndRemoveAudioPlayer';

const MAIN_BGM_VOLUME = 0.35;
const PLAYBACK_START_DELAY_MS = 150;
const MAIN_BGM_GLOBAL_KEY = '__studentAppMainBgmRuntime';

type MainBgmRuntimeState = {
  isAppActive: boolean;
  isPlaybackAllowed: boolean;
  muteRequestIds: Set<number>;
  nextMuteRequestId: number;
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
  stopAndRemoveAudioPlayer(player);
}

export function setMainBgmAppActive(isAppActive: boolean) {
  const state = getMainBgmRuntimeState();

  state.isAppActive = isAppActive;
  syncMainBgmRuntime();
}

export function setMainBgmPlaybackAllowed(isPlaybackAllowed: boolean) {
  const state = getMainBgmRuntimeState();

  state.isPlaybackAllowed = isPlaybackAllowed;
  syncMainBgmRuntime();
}

export function requestMainBgmMute() {
  const state = getMainBgmRuntimeState();
  const requestId = state.nextMuteRequestId;

  state.nextMuteRequestId += 1;
  state.muteRequestIds.add(requestId);
  syncMainBgmRuntime();

  return () => {
    const currentState = getMainBgmRuntimeState();

    currentState.muteRequestIds.delete(requestId);
    syncMainBgmRuntime();
  };
}

function syncMainBgmRuntime() {
  const state = getMainBgmRuntimeState();

  if (!state.isAppActive || !state.isPlaybackAllowed || state.muteRequestIds.size > 0) {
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
  const player = state.player;

  clearMainBgmPlaybackTimer();

  if (!player) {
    return;
  }

  safelyRunBgmAction(() => {
    player.volume = 0;
  });
  safelyRunBgmAction(() => {
    player.pause();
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
    isPlaybackAllowed: true,
    muteRequestIds: new Set<number>(),
    nextMuteRequestId: 1,
    playbackTimer: null,
    player: null,
  };

  globalScope[MAIN_BGM_GLOBAL_KEY].isPlaybackAllowed ??= true;
  globalScope[MAIN_BGM_GLOBAL_KEY].muteRequestIds ??= new Set<number>();
  globalScope[MAIN_BGM_GLOBAL_KEY].nextMuteRequestId ??= 1;

  return globalScope[MAIN_BGM_GLOBAL_KEY];
}

function safelyRunBgmAction(action: () => void) {
  try {
    action();
  } catch {
    // A previous BGM player can be disposed while React remounts the root during app resume.
  }
}
