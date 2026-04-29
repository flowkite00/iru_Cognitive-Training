export type InferenceSpeakingPhase = 'done' | 'intro' | 'question'

export type InferenceOption = {
  id: string
  text: string
}

export type InferenceQuestion = {
  answerId: string
  id: string
  level: 1 | 2 | 3
  options: InferenceOption[]
  passage: string
  question: string
}
