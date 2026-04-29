export type GoNoGoStimulusType = 'GO' | 'NOGO'
export type GoNoGoPhase = 'intro' | 'fixation' | 'stimulus' | 'feedback' | 'done'
export type GoNoGoFeedbackTone = 'correct' | 'wrong' | null

export type GoNoGoTrial = {
  difficultyLevel?: number
  fixationMs?: number
  order: number
  stimulusMs?: number
  stimulusType: GoNoGoStimulusType
}
