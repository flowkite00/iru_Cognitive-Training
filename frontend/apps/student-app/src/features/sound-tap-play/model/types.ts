export type SoundTapPhase = 'intro' | 'waiting' | 'signal' | 'transition' | 'done';

export type SoundTapTrial = {
  order: number;
  go: boolean;
  jitterMs: number;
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
  order: number;
  go: boolean;
  correct: boolean;
  reactionTimeMs: number | null;
  errorType: 'none' | 'premature' | 'omission' | 'false_alarm';
};

