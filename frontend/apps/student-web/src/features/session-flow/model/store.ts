import { getArea, type AreaId, type GameMeta, type GameOrder } from '../../../entities/training'

export type LearningSessionId = 'A' | 'B' | 'C'

export type TrainingFlowState = {
  areaOrder: AreaId[]
  completedAreaIds: AreaId[]
  completedAt: number | null
  selectedGameOrder: GameOrder
  sessionId: LearningSessionId
  startedAt: number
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

const SESSION_GAME_ORDER: Record<LearningSessionId, GameOrder> = {
  A: 1,
  B: 2,
  C: 3,
}

const LEARNING_SESSION_STORAGE_KEY = 'learningSession'
const TRAINING_FLOW_STORAGE_KEY = 'trainingFlow'

export function saveLearningSessionSelection(sessionId: LearningSessionId) {
  const selectedAt = Date.now()
  const flowState: TrainingFlowState = {
    areaOrder: [...TRAINING_FLOW_AREA_ORDER],
    completedAreaIds: [],
    completedAt: null,
    selectedGameOrder: SESSION_GAME_ORDER[sessionId],
    sessionId,
    startedAt: selectedAt,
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

  return getArea(areaId).games.find((game) => game.order === flowState.selectedGameOrder) ?? null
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
