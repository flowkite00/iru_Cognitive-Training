import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioSource,
  type AudioStatus,
} from 'expo-audio';

import { stopAndRemoveAudioPlayer } from './stopAndRemoveAudioPlayer';

type PlayAudioSourceWithCompletionOptions = {
  downloadFirst?: boolean;
  fallbackMs?: number;
  onComplete: () => void;
  updateInterval?: number;
  warnLabel?: string;
};

type PlayAudioSourceWithCompletionResult = {
  cleanup: () => void;
  player: AudioPlayer | null;
};

const DEFAULT_AUDIO_COMPLETION_FALLBACK_MS = 10000;

export function playAudioSourceWithCompletion(
  audioSource: AudioSource,
  {
    downloadFirst,
    fallbackMs = DEFAULT_AUDIO_COMPLETION_FALLBACK_MS,
    onComplete,
    updateInterval = 250,
    warnLabel = 'audio',
  }: PlayAudioSourceWithCompletionOptions,
): PlayAudioSourceWithCompletionResult {
  let isCancelled = false;
  let isCleanedUp = false;
  let hasCompleted = false;
  let fallbackTimeout: ReturnType<typeof setTimeout> | null = null;

  const clearFallbackTimeout = () => {
    if (fallbackTimeout) {
      clearTimeout(fallbackTimeout);
      fallbackTimeout = null;
    }
  };

  const complete = () => {
    if (hasCompleted || isCancelled) {
      return;
    }

    hasCompleted = true;
    clearFallbackTimeout();
    onComplete();
    cleanupResources();
  };

  let player: AudioPlayer;
  try {
    player = createAudioPlayer(audioSource, {
      downloadFirst,
      keepAudioSessionActive: true,
      updateInterval,
    });
  } catch (error) {
    console.warn(`[student-app] failed to create ${warnLabel} player`, error);
    onComplete();

    return {
      cleanup: () => {
        isCancelled = true;
      },
      player: null,
    };
  }

  const subscription = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
    if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration)) {
      complete();
    }
  });

  const cleanupResources = () => {
    if (isCleanedUp) {
      return;
    }

    isCleanedUp = true;
    clearFallbackTimeout();
    try {
      subscription.remove();
    } catch {
      // Subscription cleanup can race with player disposal on quick route changes.
    }
    stopAndRemoveAudioPlayer(player);
  };

  void setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: false,
  })
    .then(() => {
      if (isCancelled || hasCompleted) {
        return;
      }

      try {
        player.play();
        fallbackTimeout = setTimeout(complete, fallbackMs);
      } catch (error) {
        console.warn(`[student-app] failed to play ${warnLabel}`, error);
        complete();
      }
    })
    .catch((error: unknown) => {
      console.warn(`[student-app] failed to prepare ${warnLabel}`, error);
      complete();
    });

  return {
    cleanup: () => {
      isCancelled = true;
      cleanupResources();
    },
    player,
  };
}
