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
const AUDIO_LOAD_TIMEOUT_MS = 8000;
const PLAY_AFTER_AUDIO_MODE_READY_DELAY_MS = 150;
const PLAY_START_CONFIRM_TIMEOUT_MS = 700;
const MAX_PLAY_START_RETRY_COUNT = 2;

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
  let loadTimeout: ReturnType<typeof setTimeout> | null = null;
  let playRequestTimeout: ReturnType<typeof setTimeout> | null = null;
  let playStartConfirmTimeout: ReturnType<typeof setTimeout> | null = null;
  let isAudioModeReady = false;
  let hasIssuedPlay = false;
  let playStartRetryCount = 0;
  let latestStatus: AudioStatus | null = null;

  const clearFallbackTimeout = () => {
    if (fallbackTimeout) {
      clearTimeout(fallbackTimeout);
      fallbackTimeout = null;
    }
  };

  const clearLoadTimeout = () => {
    if (loadTimeout) {
      clearTimeout(loadTimeout);
      loadTimeout = null;
    }
  };

  const clearPlayStartConfirmTimeout = () => {
    if (playStartConfirmTimeout) {
      clearTimeout(playStartConfirmTimeout);
      playStartConfirmTimeout = null;
    }
  };

  const clearPlayRequestTimeout = () => {
    if (playRequestTimeout) {
      clearTimeout(playRequestTimeout);
      playRequestTimeout = null;
    }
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

  const cleanupResources = () => {
    if (isCleanedUp) {
      return;
    }

    isCleanedUp = true;
    clearFallbackTimeout();
    clearLoadTimeout();
    clearPlayRequestTimeout();
    clearPlayStartConfirmTimeout();
    try {
      subscription.remove();
    } catch {
      // Subscription cleanup can race with player disposal on quick route changes.
    }
    stopAndRemoveAudioPlayer(player);
  };

  const complete = () => {
    if (hasCompleted || isCancelled) {
      return;
    }

    hasCompleted = true;
    cleanupResources();
    onComplete();
  };

  const getStatusSnapshot = (status: AudioStatus | null) => (
    status
      ? {
          currentTime: status.currentTime,
          duration: status.duration,
          isLoaded: status.isLoaded,
          playbackState: status.playbackState,
          playing: status.playing,
          timeControlStatus: status.timeControlStatus,
        }
      : null
  );

  const hasPlaybackActuallyStarted = () => (
    latestStatus?.playing === true ||
    latestStatus?.timeControlStatus === 'playing' ||
    (latestStatus?.currentTime ?? 0) > 0
  );

  const schedulePlayStartConfirmation = () => {
    clearPlayStartConfirmTimeout();
    playStartConfirmTimeout = setTimeout(() => {
      playStartConfirmTimeout = null;

      if (
        isCancelled ||
        hasCompleted ||
        !hasIssuedPlay ||
        hasPlaybackActuallyStarted()
      ) {
        return;
      }

      if (playStartRetryCount >= MAX_PLAY_START_RETRY_COUNT) {
        console.warn(`[student-app] ${warnLabel} did not enter playing state after play retries`, {
          status: getStatusSnapshot(latestStatus),
        });
        return;
      }

      playStartRetryCount += 1;
      try {
        player.volume = 1;
        player.play();
        console.warn(`[student-app] retrying ${warnLabel} playback start`, {
          retryCount: playStartRetryCount,
          status: getStatusSnapshot(latestStatus),
        });
        schedulePlayStartConfirmation();
      } catch (error) {
        console.warn(`[student-app] failed to retry ${warnLabel} playback`, error);
        complete();
      }
    }, PLAY_START_CONFIRM_TIMEOUT_MS);
  };

  const requestPlay = (reason: string) => {
    if (isCancelled || hasCompleted || hasIssuedPlay || !isAudioModeReady) {
      return;
    }

    hasIssuedPlay = true;
    clearLoadTimeout();

    playRequestTimeout = setTimeout(() => {
      playRequestTimeout = null;

      if (isCancelled || hasCompleted) {
        return;
      }

      try {
        player.volume = 1;
        player.play();
        fallbackTimeout = setTimeout(complete, fallbackMs);
        schedulePlayStartConfirmation();
        if (__DEV__) {
          // eslint-disable-next-line no-console -- Useful for diagnosing device-specific Android audio startup issues.
          console.log(`[student-app] started ${warnLabel}`, {
            reason,
            status: getStatusSnapshot(latestStatus),
          });
        }
      } catch (error) {
        console.warn(`[student-app] failed to play ${warnLabel}`, error);
        complete();
      }
    }, PLAY_AFTER_AUDIO_MODE_READY_DELAY_MS);
  };

  const subscription = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
    latestStatus = status;

    if (hasPlaybackActuallyStarted()) {
      clearPlayStartConfirmTimeout();
    }

    if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration)) {
      complete();
      return;
    }

    if (status.isLoaded) {
      requestPlay(downloadFirst ? 'download-first-loaded' : 'source-loaded');
    }
  });

  void setAudioModeAsync({
    interruptionMode: 'doNotMix',
    playsInSilentMode: true,
    shouldPlayInBackground: false,
  })
    .then(() => {
      if (isCancelled || hasCompleted) {
        return;
      }

      isAudioModeReady = true;

      if (latestStatus?.isLoaded) {
        requestPlay('already-loaded');
        return;
      }

      loadTimeout = setTimeout(() => {
        console.warn(`[student-app] ${warnLabel} was not loaded before playback timeout`, {
          status: getStatusSnapshot(latestStatus),
        });
        requestPlay('load-timeout');
      }, AUDIO_LOAD_TIMEOUT_MS);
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
