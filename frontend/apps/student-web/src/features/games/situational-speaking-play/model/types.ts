export type SituationalSpeakingLevel = 1 | 2 | 3 | 4 | 5
export type SituationalChoiceKind = 'correct' | 'hurtful' | 'offTopic'
export type SituationalSpeakingPhase = 'done' | 'intro' | 'playing'

export type SituationalSpeakingChoice = {
  id: string
  kind: SituationalChoiceKind
  text: string
}

export type SituationalSpeakingProblem = {
  answerTimeMs: number
  audioUrl: string
  choices: SituationalSpeakingChoice[]
  contextImageUrl: string
  correctChoiceId: string
  id: string
  level: SituationalSpeakingLevel
  situation: string
}
