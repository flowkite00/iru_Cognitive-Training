export type NBackDifficultyLevel = 1 | 2 | 3;

export type NBackPhase = 'intro' | 'show' | 'blank' | 'finished';

export type NBackTrial = {
  answerTimeMs?: number;
  difficultyLevel: NBackDifficultyLevel;
  backLevel: number;
  assetId: number;
  assetIndex: number;
  isTarget: boolean;
  scored: boolean;
};

export type NBackSession = {
  session_id: string;
  difficultyLevel: NBackDifficultyLevel;
  problemCount: number;
  answerTimeMs: number;
  totalTimeLimitMs: number;
  checkPer: number;
  node_types: number;
  problems: NBackTrial[];
};

export type NBackTrialOutcome =
  | 'hit'
  | 'omission_error'
  | 'correct_rejection'
  | 'commission_error';

export type NBackTrialResult = {
  session_id: string;
  trial_index: number;
  response: boolean;
  is_correct: boolean;
  reaction_time_ms: number | null;
  outcome: NBackTrialOutcome;
};
