export type StarPositionPhase = 'intro' | 'memorize' | 'recall' | 'finished'
export type StarPositionCueType = 'distractor' | 'target'

export type StarPositionCue = {
  id: string
  slotIndex: number
  type: StarPositionCueType
}

export type StarPositionRound = {
  cues: StarPositionCue[]
  difficultyLevel: number
  displayTimeMs: number
  id: string
  order: number
  responseTimeMs: number
  slotCount: number
  starIndex: number
  targetSlotIndices: number[]
}

export type StarPositionOutcome = 'failed' | 'success' | null
