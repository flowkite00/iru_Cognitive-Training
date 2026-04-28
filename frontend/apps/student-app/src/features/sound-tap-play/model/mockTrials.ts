import type { SoundTapLevelConfig, SoundTapTrial } from './types';

export const SOUND_TAP_LEVEL_CONFIGS: Record<number, SoundTapLevelConfig> = {
  1: {
    difficultyLevel: 1,
    problemCount: 3,
    goRate: 100,
    minJitterMs: 500,
    maxJitterMs: 900,
    responseTimeMs: 900,
  },
  2: {
    difficultyLevel: 2,
    problemCount: 3,
    goRate: 100,
    minJitterMs: 500,
    maxJitterMs: 900,
    responseTimeMs: 850,
  },
  3: {
    difficultyLevel: 3,
    problemCount: 3,
    goRate: 100,
    minJitterMs: 500,
    maxJitterMs: 900,
    responseTimeMs: 800,
  },
  4: {
    difficultyLevel: 4,
    problemCount: 3,
    goRate: 80,
    minJitterMs: 500,
    maxJitterMs: 900,
    responseTimeMs: 700,
  },
  5: {
    difficultyLevel: 5,
    problemCount: 3,
    goRate: 75,
    minJitterMs: 500,
    maxJitterMs: 900,
    responseTimeMs: 600,
  },
};

const DEFAULT_LEVEL = 4;

const randomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

const shuffle = <T,>(items: T[]) => {
  const nextItems = [...items];

  for (let index = nextItems.length - 1; index > 0; index -= 1) {
    const targetIndex = randomInt(0, index);
    [nextItems[index], nextItems[targetIndex]] = [nextItems[targetIndex], nextItems[index]];
  }

  return nextItems;
};

export const createSoundTapTrials = (
  config: SoundTapLevelConfig = SOUND_TAP_LEVEL_CONFIGS[DEFAULT_LEVEL],
): SoundTapTrial[] => {
  const goCount = Math.round(config.problemCount * (config.goRate / 100));
  const goSignals = shuffle([
    ...Array.from({ length: goCount }, () => true),
    ...Array.from({ length: config.problemCount - goCount }, () => false),
  ]);

  return goSignals.map((go, order) => ({
    order,
    go,
    jitterMs: randomInt(config.minJitterMs, config.maxJitterMs),
  }));
};

export const defaultSoundTapConfig = SOUND_TAP_LEVEL_CONFIGS[DEFAULT_LEVEL];

