export type DigitSpanMode = 'backward' | 'forward'
export type DigitSpanStage = 'intro' | 'playing' | 'transition' | 'finished'
export type DigitSpanOutcome = 'failed' | 'success' | null

export type DigitSpanProblem = {
  answerSequence: number[]
  difficultyLevel: number
  dwellMs: number
  id: string
  mode: DigitSpanMode
  order: number
  sequence: number[]
}

export type DigitSpanSessionProblems = Record<DigitSpanMode, DigitSpanProblem[]>
