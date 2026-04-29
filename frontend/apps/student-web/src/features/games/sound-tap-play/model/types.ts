export type SoundTapPhase = 'intro' | 'waiting' | 'signal' | 'transition' | 'done'

export type SoundTapTrial = {
  difficultyLevel?: number
  order: number
  go: boolean
  jitterMs: number
  responseTimeMs: number
}

export type SoundTapTrialResult = {
  correct: boolean
  difficultyLevel?: number
  reactionTimeMs: number | null
  responseTimeMs: number
  go: boolean
  order: number
  errorType: 'none' | 'premature' | 'omission' | 'false_alarm'
}

export type SoundTapTargetPosition = {
  left: `${number}%`
  top: `${number}%`
}
