export type NBackDifficultyLevel = 1 | 2 | 3

export type NBackPhase = 'intro' | 'show' | 'blank' | 'finished'

export type NBackTrial = {
  answerTimeMs?: number
  assetId: number
  assetIndex: number
  backLevel: number
  isTarget: boolean
}

export type NBackSession = {
  answerTimeMs: number
  assetList: string[]
  checkPer: number
  difficultyLevel: NBackDifficultyLevel
  problemCount: number
  problems: NBackTrial[]
  sessionId: string
}

export type NBackTrialOutcome =
  | 'commission_error'
  | 'correct_rejection'
  | 'hit'
  | 'omission_error'

export type NBackTrialResult = {
  isCorrect: boolean
  outcome: NBackTrialOutcome
  reactionTimeMs: number | null
  response: boolean
  trialIndex: number
}
