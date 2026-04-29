import { getArea, type AreaId, type GameId, type GameMeta } from '../../../entities/training'
import {
  completeTrainingSession,
  saveGameResults,
  TRAINING_SESSION_NO_BY_ID,
  type BackendGameType,
  type BackendTrainingGame,
  type GameProblemResult,
  type LearningSessionId,
  type TrainingSessionStartResponse,
} from '../../../shared/api/trainingSession'

export type { LearningSessionId }

export type TrainingFlowState = {
  areaOrder: AreaId[]
  backendCompletedAt: number | null
  completedAreaIds: AreaId[]
  completedAt: number | null
  games: BackendTrainingGame[]
  pendingGameResultsByArea: Partial<Record<AreaId, GameProblemResult[]>>
  sessionGameResultSubmittedIds: number[]
  sessionId: LearningSessionId
  sessionNo: number
  startedAt: number
  trainingSessionId: number
}

export type TrainingFlowCompletionTarget =
  | {
      nextAreaId: AreaId
      status: 'next-area'
    }
  | {
      status: 'all-complete'
    }

export const TRAINING_FLOW_AREA_ORDER: AreaId[] = [
  'attention',
  'memory',
  'language',
  'problem-solving',
]

const BACKEND_GAME_TYPE_BY_GAME_ID: Record<GameId, BackendGameType> = {
  'digit-span': 'DIGIT_SPAN',
  'go-no-go': 'GO_NOGO',
  'inference-speaking': 'REASONING_SPEECH',
  'n-back': 'N_BACK',
  'puzzle-match': 'RAVEN_PUZZLE',
  'raven-matrices': 'RAVEN_MATRIX',
  'shadow-match': 'SHADOW',
  'situational-speaking': 'SOCIAL_SKILL',
  'sound-tap': 'TAP_ON_SOUND',
  'star-position': 'STAR_POSITION_MEMORY',
  'tower-of-hanoi': 'HANOI',
  'vocabulary-context': 'VOCABULARY_COMPREHENSION',
}

const LEARNING_SESSION_STORAGE_KEY = 'learningSession'
const TRAINING_FLOW_STORAGE_KEY = 'trainingFlow'

export function getTrainingSessionNo(sessionId: LearningSessionId) {
  return TRAINING_SESSION_NO_BY_ID[sessionId]
}

export function saveLearningSessionSelection(
  sessionId: LearningSessionId,
  backendSession: TrainingSessionStartResponse,
) {
  const selectedAt = Date.now()
  const flowState: TrainingFlowState = {
    areaOrder: [...TRAINING_FLOW_AREA_ORDER],
    backendCompletedAt: null,
    completedAreaIds: [],
    completedAt: null,
    games: backendSession.games,
    pendingGameResultsByArea: {},
    sessionGameResultSubmittedIds: [],
    sessionId,
    sessionNo: backendSession.sessionNo,
    startedAt: selectedAt,
    trainingSessionId: backendSession.trainingSessionId,
  }

  sessionStorage.setItem(LEARNING_SESSION_STORAGE_KEY, sessionId)
  writeTrainingFlowState(flowState)
}

export function getTrainingFlowState() {
  return readTrainingFlowState()
}

export function getActiveTrainingAreaId() {
  const flowState = readTrainingFlowState()

  if (!flowState || flowState.completedAt) {
    return null
  }

  return flowState.areaOrder[flowState.completedAreaIds.length] ?? null
}

export function isTrainingAreaPlayable(areaId: AreaId) {
  const flowState = readTrainingFlowState()

  if (!flowState) {
    return true
  }

  if (flowState.completedAt) {
    return false
  }

  return getActiveTrainingAreaId() === areaId
}

export function getAssignedTrainingGame(areaId: AreaId): GameMeta | null {
  const flowState = readTrainingFlowState()

  if (!flowState) {
    return null
  }

  return getArea(areaId).games.find((game) => {
    const gameType = BACKEND_GAME_TYPE_BY_GAME_ID[game.id]

    return flowState.games.some((backendGame) => backendGame.gameType === gameType)
  }) ?? null
}

export function getAssignedBackendTrainingGame(areaId: AreaId) {
  const flowState = readTrainingFlowState()
  const assignedGame = getAssignedTrainingGame(areaId)

  if (!flowState || !assignedGame) {
    return null
  }

  const gameType = BACKEND_GAME_TYPE_BY_GAME_ID[assignedGame.id]

  return flowState.games.find((backendGame) => backendGame.gameType === gameType) ?? null
}

export function getBackendTrainingGamePayload(areaId: AreaId) {
  return getAssignedBackendTrainingGame(areaId)?.levels[0]?.payload ?? null
}

export function getBackendTrainingGameLevels(areaId: AreaId) {
  return getAssignedBackendTrainingGame(areaId)?.levels ?? []
}

export function saveAssignedTrainingGameResults(areaId: AreaId, results: GameProblemResult[]) {
  const flowState = readTrainingFlowState()

  if (!flowState) {
    return
  }

  writeTrainingFlowState({
    ...flowState,
    pendingGameResultsByArea: {
      ...flowState.pendingGameResultsByArea,
      [areaId]: results,
    },
  })
}

export async function submitAssignedTrainingGameResults(
  areaId: AreaId,
  results?: GameProblemResult[],
) {
  const flowState = readTrainingFlowState()
  const backendGame = getAssignedBackendTrainingGame(areaId)

  if (!flowState || !backendGame) {
    return null
  }

  if (flowState.sessionGameResultSubmittedIds.includes(backendGame.sessionGameId)) {
    return null
  }

  const gameResults = normalizeGameResults(results ?? flowState.pendingGameResultsByArea[areaId] ?? [])

  if (gameResults.length === 0) {
    return null
  }

  const response = await saveGameResults({
    gameId: backendGame.gameId,
    results: gameResults,
    sessionGameId: backendGame.sessionGameId,
    trainingSessionId: flowState.trainingSessionId,
  })

  writeTrainingFlowState({
    ...flowState,
    sessionGameResultSubmittedIds: [
      ...flowState.sessionGameResultSubmittedIds,
      backendGame.sessionGameId,
    ],
  })

  return response
}

export async function completeBackendTrainingSession() {
  const flowState = readTrainingFlowState()

  if (!flowState || flowState.backendCompletedAt) {
    return null
  }

  const elapsedMs = (flowState.completedAt ?? Date.now()) - flowState.startedAt
  const totalDurationSeconds = Math.max(0, Math.round(elapsedMs / 1000))
  const response = await completeTrainingSession(flowState.trainingSessionId, totalDurationSeconds)

  writeTrainingFlowState({
    ...flowState,
    backendCompletedAt: Date.now(),
  })

  return response
}

export function completeTrainingArea(areaId: AreaId): TrainingFlowCompletionTarget {
  const flowState = readTrainingFlowState()

  if (!flowState || flowState.completedAt) {
    return { status: 'all-complete' }
  }

  const activeAreaId = getActiveTrainingAreaId()

  if (activeAreaId !== areaId) {
    const nextAreaId = activeAreaId ?? flowState.areaOrder[0]

    return nextAreaId ? { nextAreaId, status: 'next-area' } : { status: 'all-complete' }
  }

  const completedAreaIds = [...flowState.completedAreaIds, areaId]

  if (completedAreaIds.length >= flowState.areaOrder.length) {
    writeTrainingFlowState({
      ...flowState,
      completedAreaIds,
      completedAt: Date.now(),
    })

    return { status: 'all-complete' }
  }

  writeTrainingFlowState({
    ...flowState,
    completedAreaIds,
  })

  const nextAreaId = flowState.areaOrder[completedAreaIds.length]

  return {
    nextAreaId,
    status: 'next-area',
  }
}

export function clearSessionFlow() {
  sessionStorage.removeItem(LEARNING_SESSION_STORAGE_KEY)
  sessionStorage.removeItem(TRAINING_FLOW_STORAGE_KEY)
  sessionStorage.removeItem('faceCheckedAt')
}

function readTrainingFlowState(): TrainingFlowState | null {
  const rawState = sessionStorage.getItem(TRAINING_FLOW_STORAGE_KEY)

  if (!rawState) {
    return null
  }

  try {
    return JSON.parse(rawState) as TrainingFlowState
  } catch {
    sessionStorage.removeItem(TRAINING_FLOW_STORAGE_KEY)
    return null
  }
}

function writeTrainingFlowState(flowState: TrainingFlowState) {
  sessionStorage.setItem(TRAINING_FLOW_STORAGE_KEY, JSON.stringify(flowState))
}

function normalizeGameResults(results: GameProblemResult[]) {
  const uniqueResults = Array.from(
    results
      .reduce((resultMap, result) => {
        resultMap.set(result.orderNo, result)
        return resultMap
      }, new Map<number, GameProblemResult>())
      .values(),
  )

  return uniqueResults
    .sort((first, second) => first.orderNo - second.orderNo)
    .map((result, index) => ({
      ...result,
      orderNo: index + 1,
      presentedPayload: null,
    }))
}
