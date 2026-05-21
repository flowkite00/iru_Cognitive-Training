import {
  createAudioPlayer,
  type AudioPlayer,
  type AudioSource,
  type AudioStatus,
} from 'expo-audio';

type PreloadAudioSourcesOptions = {
  retryCount?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
  warnLabel?: string;
};

const DEFAULT_AUDIO_PRELOAD_RETRY_COUNT = 1;
const DEFAULT_AUDIO_PRELOAD_RETRY_DELAY_MS = 500;
const DEFAULT_AUDIO_PRELOAD_TIMEOUT_MS = 30000;
const preloadPromises = new Map<string, Promise<boolean>>();

export function preloadAudioSources(
  sources: readonly AudioSource[],
  options: PreloadAudioSourcesOptions = {},
) {
  const uniqueSources = Array.from(
    new Map(
      sources
        .map((source): [string, AudioSource] | null => {
          const key = getAudioSourceKey(source);
          return key ? [key, source] : null;
        })
        .filter((entry): entry is [string, AudioSource] => entry != null),
    ).entries(),
  );

  if (uniqueSources.length === 0) {
    return Promise.resolve(true);
  }

  return preloadAudioEntriesWithRetry(uniqueSources, {
    retryCount: options.retryCount ?? DEFAULT_AUDIO_PRELOAD_RETRY_COUNT,
    retryDelayMs: options.retryDelayMs ?? DEFAULT_AUDIO_PRELOAD_RETRY_DELAY_MS,
    timeoutMs: options.timeoutMs ?? DEFAULT_AUDIO_PRELOAD_TIMEOUT_MS,
    warnLabel: options.warnLabel ?? 'audio source',
  });
}

async function preloadAudioEntriesWithRetry(
  entries: [string, AudioSource][],
  {
    retryCount,
    retryDelayMs,
    timeoutMs,
    warnLabel,
  }: {
    retryCount: number;
    retryDelayMs: number;
    timeoutMs: number;
    warnLabel: string;
  },
) {
  let pendingEntries = entries;

  for (let attempt = 0; attempt <= retryCount; attempt += 1) {
    const results = await Promise.all(
      pendingEntries.map(async ([key, source]) => {
        const didPreload = await preloadAudioEntry(key, source, {
          timeoutMs,
          warnLabel,
        });

        return {
          didPreload,
          key,
          source,
        };
      }),
    );

    pendingEntries = results
      .filter((result) => !result.didPreload)
      .map((result): [string, AudioSource] => [result.key, result.source]);

    if (pendingEntries.length === 0) {
      return true;
    }

    if (attempt < retryCount) {
      console.warn(`[student-app] retrying ${warnLabel} preload`, {
        failedCount: pendingEntries.length,
        nextAttempt: attempt + 2,
        totalAttempts: retryCount + 1,
      });
      await delay(retryDelayMs);
    }
  }

  return false;
}

function preloadAudioEntry(
  key: string,
  source: AudioSource,
  {
    timeoutMs,
    warnLabel,
  }: {
    timeoutMs: number;
    warnLabel: string;
  },
) {
  if (!preloadPromises.has(key)) {
    preloadPromises.set(
      key,
      preloadAudioSourceOnce(source, {
        timeoutMs,
        warnLabel,
      }).then((didPreload) => {
        if (!didPreload) {
          preloadPromises.delete(key);
        }

        return didPreload;
      }),
    );
  }

  return preloadPromises.get(key) ?? Promise.resolve(false);
}

function preloadAudioSourceOnce(
  source: AudioSource,
  {
    timeoutMs,
    warnLabel,
  }: {
    timeoutMs: number;
    warnLabel: string;
  },
) {
  return new Promise<boolean>((resolve) => {
    let player: AudioPlayer | null = null;
    let subscription: { remove: () => void } | null = null;
    let timeout: ReturnType<typeof setTimeout> | null = null;
    let latestStatus: AudioStatus | null = null;
    let isSettled = false;

    const cleanup = () => {
      if (timeout) {
        clearTimeout(timeout);
        timeout = null;
      }

      try {
        subscription?.remove();
      } catch {
        // Ignore cleanup errors.
      }
      subscription = null;

      try {
        player?.remove();
      } catch {
        // Ignore cleanup errors.
      }
      player = null;
    };

    const finish = (didPreload: boolean) => {
      if (isSettled) {
        return;
      }

      isSettled = true;
      cleanup();
      resolve(didPreload);
    };

    try {
      player = createAudioPlayer(source, {
        downloadFirst: true,
        updateInterval: 250,
      });
    } catch (error) {
      console.warn(`[student-app] failed to create preload player for ${warnLabel}`, error);
      finish(false);
      return;
    }

    latestStatus = player.currentStatus;
    if (latestStatus.isLoaded) {
      finish(true);
      return;
    }

    subscription = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
      latestStatus = status;

      if (status.isLoaded) {
        finish(true);
      }
    });

    timeout = setTimeout(() => {
      console.warn(`[student-app] ${warnLabel} preload timed out`, {
        source: getAudioSourceKey(source),
        status: latestStatus
          ? {
              currentTime: latestStatus.currentTime,
              duration: latestStatus.duration,
              isLoaded: latestStatus.isLoaded,
              playbackState: latestStatus.playbackState,
              playing: latestStatus.playing,
              timeControlStatus: latestStatus.timeControlStatus,
            }
          : null,
      });
      finish(false);
    }, timeoutMs);
  });
}

function getAudioSourceKey(source: AudioSource) {
  if (source == null) {
    return null;
  }

  if (typeof source === 'string' || typeof source === 'number') {
    return String(source);
  }

  if (typeof source === 'object') {
    if (typeof source.uri === 'string') {
      return source.uri;
    }

    if (typeof source.assetId === 'number') {
      return String(source.assetId);
    }
  }

  return null;
}

function delay(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}
