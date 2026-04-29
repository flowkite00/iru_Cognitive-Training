export type ShadowMatchOptionId = string
export type ShadowMatchPhase = 'intro' | 'playing' | 'done'

export type ShadowMatchOption = {
  id: ShadowMatchOptionId
  image: string
  isAnswer?: boolean
  label: string
  optionOrder?: number
}

export type ShadowMatchLevel = {
  answerId: ShadowMatchOptionId
  answerTimeMs?: number
  difficultyLevel?: number
  id: string
  guideText: string
  helperImage?: string
  helperImagePosition?: 'top' | 'side'
  questionId?: string
  problemImage: string
  options: readonly ShadowMatchOption[]
}
