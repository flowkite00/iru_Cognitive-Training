import { apiRequest } from './client'

export type LearningSessionId = 'A' | 'B' | 'C'

export type TrainingSessionNo = 1 | 2 | 3

export type BackendGameType =
  | 'DIGIT_SPAN'
  | 'GO_NOGO'
  | 'HANOI'
  | 'N_BACK'
  | 'RAVEN_MATRIX'
  | 'RAVEN_PUZZLE'
  | 'REASONING_SPEECH'
  | 'SHADOW'
  | 'SOCIAL_SKILL'
  | 'STAR_POSITION_MEMORY'
  | 'TAP_ON_SOUND'
  | 'VOCABULARY_COMPREHENSION'

export type BackendGameLevel = {
  difficultyLevel: number
  payload: unknown
  problemCount: number
}

export type BackendTrainingGame = {
  gameId: number
  gameOrder: number
  gameType: BackendGameType
  levels: BackendGameLevel[]
  sessionGameId: number
}

export type TrainingSessionStartResponse = {
  childId: number
  games: BackendTrainingGame[]
  sessionNo: TrainingSessionNo
  status: string
  trainingSessionId: number
}

export type GameProblemResult = {
  answerChangeCount?: number | null
  durationMs?: number | null
  isCorrect: boolean
  orderNo: number
  presentedPayload?: string | null
  problemId?: number | null
  resultPayload?: object | null
  resultType?: string | null
  selectedAnswer?: string | null
  startedAt?: string | null
  submittedAt?: string | null
}

export type GameResultsSaveResponse = {
  gameId: number
  receivedCount: number
  sessionGameId: number
  status: string
  trainingSessionId: number
}

export type TrainingSessionCompleteResponse = {
  status: string
  totalDurationSeconds: number | null
  trainingSessionId: number
}

export const TRAINING_SESSION_NO_BY_ID: Record<LearningSessionId, TrainingSessionNo> = {
  A: 1,
  B: 2,
  C: 3,
}

export function startTrainingSession(sessionNo: TrainingSessionNo, childId: number) {
  return apiRequest<TrainingSessionStartResponse>(`/v1.0.0/training-sessions/${sessionNo}`, {
    method: 'POST',
    body: { childId },
  })
}

export function saveGameResults({
  gameId,
  results,
  sessionGameId,
  trainingSessionId,
}: {
  gameId: number
  results: GameProblemResult[]
  sessionGameId: number
  trainingSessionId: number
}) {
  return apiRequest<GameResultsSaveResponse>(
    `/v1.0.0/training-sessions/${trainingSessionId}/games/${sessionGameId}/results`,
    {
      method: 'POST',
      body: {
        gameId,
        results,
      },
    },
  )
}

export function completeTrainingSession(
  trainingSessionId: number,
  totalDurationSeconds?: number | null,
) {
  return apiRequest<TrainingSessionCompleteResponse>(
    `/v1.0.0/training-sessions/${trainingSessionId}/complete`,
    {
    method: 'POST',
      body: totalDurationSeconds == null ? {} : { totalDurationSeconds },
    },
  )
}
