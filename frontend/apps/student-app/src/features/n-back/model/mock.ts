import type { NBackSession, NBackTrial, NBackTrialOutcome, NBackTrialResult } from '../types';

const MOCK_ASSET_LIST = [
  'asset://n-back/candy-fluff',
  'asset://n-back/churros',
  'asset://n-back/popcorn',
] as const;

function createProblems(): NBackTrial[] {
  return [
    { backLevel: 2, assetId: 1, assetIndex: 0, isTarget: false },
    { backLevel: 2, assetId: 2, assetIndex: 1, isTarget: false },
    { backLevel: 2, assetId: 1, assetIndex: 0, isTarget: true },
    { backLevel: 2, assetId: 3, assetIndex: 2, isTarget: false },
    { backLevel: 2, assetId: 2, assetIndex: 1, isTarget: false },
    { backLevel: 2, assetId: 3, assetIndex: 2, isTarget: true },
    { backLevel: 2, assetId: 1, assetIndex: 0, isTarget: false },
    { backLevel: 2, assetId: 1, assetIndex: 0, isTarget: false },
    { backLevel: 2, assetId: 2, assetIndex: 1, isTarget: false },
    { backLevel: 2, assetId: 1, assetIndex: 0, isTarget: true },
  ];
}

export const mockNBackSession: NBackSession = {
  session_id: 'mock-session-nback-001',
  difficultyLevel: 3,
  problemCount: 10,
  answerTimeMs: 2000,
  assetList: [...MOCK_ASSET_LIST],
  checkPer: 50,
  node_types: 3,
  problems: createProblems(),
};

export function buildTrialResult(params: {
  reactionTimeMs: number | null;
  response: boolean;
  sessionId: string;
  trialIndex: number;
  trial: NBackTrial;
}): NBackTrialResult {
  const { reactionTimeMs, response, sessionId, trial, trialIndex } = params;

  let outcome: NBackTrialOutcome;

  if (trial.isTarget) {
    outcome = response ? 'hit' : 'omission_error';
  } else {
    outcome = response ? 'commission_error' : 'correct_rejection';
  }

  return {
    session_id: sessionId,
    trial_index: trialIndex,
    response,
    is_correct: outcome === 'hit' || outcome === 'correct_rejection',
    reaction_time_ms: reactionTimeMs,
    outcome,
  };
}
