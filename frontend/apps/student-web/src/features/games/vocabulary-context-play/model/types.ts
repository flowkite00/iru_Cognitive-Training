export type VocabularyContextPhase = 'done' | 'intro' | 'question' | 'stt'

export type VocabularyOption = {
  id: string
  text: string
}

export type VocabularyQuestion = {
  answerId: string
  id: string
  level: 1 | 2 | 3
  options: VocabularyOption[]
  passage: string
  question: string
  targetWord: string
}
