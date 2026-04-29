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

const BACKEND_GAME_TYPES = new Set<BackendGameType>([
  'DIGIT_SPAN',
  'GO_NOGO',
  'HANOI',
  'N_BACK',
  'RAVEN_MATRIX',
  'RAVEN_PUZZLE',
  'REASONING_SPEECH',
  'SHADOW',
  'SOCIAL_SKILL',
  'STAR_POSITION_MEMORY',
  'TAP_ON_SOUND',
  'VOCABULARY_COMPREHENSION',
])

export function startTrainingSession(sessionNo: TrainingSessionNo, childId: number) {
  return apiRequest<TrainingSessionStartResponse>(`/v1.0.0/training-sessions/${sessionNo}`, {
    method: 'POST',
    body: { childId },
  }).then((data) => {
    assertNumber(data.trainingSessionId, 'trainingSessionId')
    assertNumber(data.childId, 'childId')
    assertNumber(data.sessionNo, 'sessionNo')
    if (!Array.isArray(data.games)) {
      throw new Error('training session response is missing games')
    }
    data.games.forEach((game, index) => {
      assertNumber(game.sessionGameId, `games[${index}].sessionGameId`)
      assertNumber(game.gameId, `games[${index}].gameId`)
      assertNumber(game.gameOrder, `games[${index}].gameOrder`)
      if (!BACKEND_GAME_TYPES.has(game.gameType)) {
        throw new Error(`training session response has an invalid games[${index}].gameType`)
      }
      if (!Array.isArray(game.levels)) {
        throw new Error(`training session response is missing games[${index}].levels`)
      }
      game.levels.forEach((level, levelIndex) => {
        assertNumber(level.difficultyLevel, `games[${index}].levels[${levelIndex}].difficultyLevel`)
        assertNumber(level.problemCount, `games[${index}].levels[${levelIndex}].problemCount`)
      })
    })
    return data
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
  ).then((data) => {
    assertNumber(data.trainingSessionId, 'trainingSessionId')
    assertNumber(data.sessionGameId, 'sessionGameId')
    assertNumber(data.gameId, 'gameId')
    assertNumber(data.receivedCount, 'receivedCount')
    return data
  })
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
  ).then((data) => {
    assertNumber(data.trainingSessionId, 'trainingSessionId')
    return data
  })
}

function assertNumber(value: unknown, fieldName: string) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error(`API response field must be a number: ${fieldName}`)
  }
}
