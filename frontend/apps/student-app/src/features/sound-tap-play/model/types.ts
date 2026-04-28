export type SoundTapPhase = 'intro' | 'waiting' | 'signal' | 'transition' | 'done';

export type SoundTapTrial = {
  difficultyLevel: number;
  order: number;
  go: boolean;
  jitterMs: number;
  responseTimeMs: number;
};

export type SoundTapLevelConfig = {
  difficultyLevel: 1 | 2 | 3 | 4 | 5;
  problemCount: number;
  goRate: number;
  responseTimeMs: number;
  minJitterMs: number;
  maxJitterMs: number;
};

export type SoundTapTrialResult = {
  difficultyLevel: number;
  order: number;
  go: boolean;
  jitterMs: number;
  correct: boolean;
  reactionTimeMs: number | null;
  responseTimeMs: number;
  errorType: 'none' | 'premature' | 'omission' | 'false_alarm';
};

