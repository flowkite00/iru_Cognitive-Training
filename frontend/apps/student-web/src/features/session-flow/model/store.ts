import { getArea, type AreaId, type GameId, type GameMeta } from '../../../entities/training'
import {
  ATTENTION_MODEL_VERSION,
  ATTENTION_SCORING_VERSION,
  createAttentionSummaryPayload,
  createAttentionWindowPayload,
} from '../../attention-monitoring/model/attentionWindow'
import type { AttentionInferenceSource } from '../../attention-monitoring/model/attentionInference'
import type { AttentionRuntimeLabel } from '../../attention-monitoring/model/attentionRuntimeModel'
import type {
  AttentionDisplayStatus,
  AttentionFrameSample,
  AttentionSamplePayload,
  AttentionSummaryPayload,
  AttentionWindowPayload,
} from '../../attention-monitoring/model/types'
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
import { uploadAttentionBatch } from '../../../shared/api/attention'

export type { LearningSessionId }

export type TrainingFlowState = {
  attentionSubmittedAreaIds: AreaId[]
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

export type SessionAttentionSample = AttentionFrameSample & {
  areaId: AreaId
  displayStatus: AttentionDisplayStatus
  gameId: GameId
  inferenceSource?: AttentionInferenceSource
  modelPredictionLabel?: string | null
  modelUsedFeatureCount?: number | null
  runtimeStatus: AttentionRuntimeLabel
  sessionId: LearningSessionId
  timestamp: string
}

export type SessionAttentionUploadPayload = {
  childId: string
  completedAt: string | null
  createdAt: string
  learningSessionId: LearningSessionId
  samples: AttentionSamplePayload[]
  sessionSummary: AttentionSummaryPayload | null
  startedAt: string
  trainingSessionId: string
  windows: AttentionWindowPayload[]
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
const ATTENTION_SAMPLE_UPLOAD_INTERVAL_MS = 500

let currentAttentionSamples: SessionAttentionSample[] = []
let currentAttentionUploadPayload: SessionAttentionUploadPayload | null = null
let isFinalAttentionSubmitted = false

export function getTrainingSessionNo(sessionId: LearningSessionId) {
  return TRAINING_SESSION_NO_BY_ID[sessionId]
}

export function saveLearningSessionSelection(
  sessionId: LearningSessionId,
  backendSession: TrainingSessionStartResponse,
) {
  const selectedAt = Date.now()
  const flowState: TrainingFlowState = {
    attentionSubmittedAreaIds: [],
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
  clearAttentionMonitoring()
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

function getAttentionChildId() {
  return String(Number(sessionStorage.getItem('childId')) || 0)
}

function getAttentionTrainingSessionId(flowState?: TrainingFlowState | null) {
  return String(flowState?.trainingSessionId ?? readTrainingFlowState()?.trainingSessionId ?? 0)
}

function getAttentionBackendGame(sample?: SessionAttentionSample) {
  if (!sample) {
    return null
  }

  const flowState = readTrainingFlowState()
  if (!flowState) {
    return null
  }

  const gameType = BACKEND_GAME_TYPE_BY_GAME_ID[sample.gameId]
  return flowState.games.find((game) => game.gameType === gameType) ?? null
}

function createAttentionContext(sample?: SessionAttentionSample) {
  const backendGame = getAttentionBackendGame(sample)

  return {
    childId: getAttentionChildId(),
    domainId: null,
    gameId: backendGame == null ? null : String(backendGame.gameId),
    problemResultId: null,
    sessionGameId: backendGame == null ? null : String(backendGame.sessionGameId),
    trainingSessionId: getAttentionTrainingSessionId(),
  }
}

function createAttentionWindows(samples: SessionAttentionSample[]) {
  const windows: AttentionWindowPayload[] = []
  const sortedSamples = [...samples].sort((first, second) => first.timestampMs - second.timestampMs)
  let windowSamples: SessionAttentionSample[] = []

  sortedSamples.forEach((sample) => {
    const firstSample = windowSamples[0]
    const shouldStartNextWindow =
      firstSample != null &&
      (sample.areaId !== firstSample.areaId ||
        sample.gameId !== firstSample.gameId ||
        sample.timestampMs - firstSample.timestampMs >= 1000)

    if (shouldStartNextWindow) {
      const payload = createAttentionWindowPayload(windowSamples, createAttentionContext(firstSample))
      if (payload) {
        windows.push(payload)
      }
      windowSamples = []
    }

    windowSamples.push(sample)
  })

  if (windowSamples.length > 0) {
    const payload = createAttentionWindowPayload(
      windowSamples,
      createAttentionContext(windowSamples[0]),
    )
    if (payload) {
      windows.push(payload)
    }
  }

  return windows
}

function createAttentionSamplePayloads(
  samples: SessionAttentionSample[],
  minIntervalMs = ATTENTION_SAMPLE_UPLOAD_INTERVAL_MS,
) {
  const payloads: AttentionSamplePayload[] = []
  const sortedSamples = [...samples].sort((first, second) => first.timestampMs - second.timestampMs)
  let previousUploadedSample: SessionAttentionSample | null = null

  sortedSamples.forEach((sample) => {
    const previousSample = previousUploadedSample
    const isSameUploadSeries =
      previousSample != null &&
      sample.areaId === previousSample.areaId &&
      sample.gameId === previousSample.gameId

    if (
      isSameUploadSeries &&
      previousSample != null &&
      sample.timestampMs - previousSample.timestampMs < minIntervalMs
    ) {
      return
    }

    const context = createAttentionContext(sample)
    const createdAt = new Date().toISOString()
    const sampledAt = new Date(sample.timestampMs).toISOString()

    payloads.push({
      attention_state: sample.attentionState,
      avg_ear: sample.avgEAR,
      baseline_ear: sample.baselineEAR,
      blur_score: sample.blurScore,
      brightness_mean: sample.brightnessMean,
      brightness_std: sample.brightnessStd,
      child_id: context.childId,
      confidence: sample.confidence,
      created_at: createdAt,
      display_status: sample.displayStatus,
      domain_id: context.domainId,
      ear_ratio: sample.earRatio,
      engagement_score: sample.engagementScore,
      extra_payload: {
        areaId: sample.areaId,
        frameHeight: sample.frameHeight,
        frameWidth: sample.frameWidth,
        gameId: sample.gameId,
        learningSessionId: sample.sessionId,
        lowEAR: sample.lowEAR,
        modelPredictionLabel: sample.modelPredictionLabel ?? null,
        modelUsedFeatureCount: sample.modelUsedFeatureCount ?? null,
        pluginStatus: sample.pluginStatus,
      },
      eye_open_score: sample.eyeOpenScore,
      face_centered_score: sample.faceCenteredScore,
      face_count: sample.faceCount,
      face_present: sample.facePresent,
      frame_motion: sample.opticalFlowMean ?? sample.landmarkJitterScore,
      game_id: context.gameId,
      gaze_center_score: sample.gazeCenterScore,
      gaze_centered: sample.gazeCentered,
      gaze_deviation: sample.gazeDeviation,
      head_away: sample.headAway,
      head_delta_pitch: sample.headDelta.pitch,
      head_delta_roll: sample.headDelta.roll,
      head_delta_yaw: sample.headDelta.yaw,
      head_pitch: sample.headPose.pitch ?? null,
      head_roll: sample.headPose.roll ?? null,
      head_stable_score: sample.headStableScore,
      head_yaw: sample.headPose.yaw ?? null,
      inference_source: sample.inferenceSource ?? null,
      input_quality_score: sample.inputQualityScore,
      landmark_jitter_score: sample.landmarkJitterScore,
      landmarks_count: sample.landmarksCount,
      model_version: ATTENTION_MODEL_VERSION,
      motion_stable_score: sample.motionStableScore,
      occlusion_score: sample.occlusionScore,
      optical_flow_mean: sample.opticalFlowMean,
      optical_flow_std: sample.opticalFlowStd,
      problem_result_id: context.problemResultId,
      reason_codes: sample.reasonCodes,
      runtime_status: sample.runtimeStatus,
      sampled_at: sampledAt,
      scoring_version: ATTENTION_SCORING_VERSION,
      selected_face_area: sample.selectedFaceArea,
      session_game_id: context.sessionGameId,
      smoothed_ear: sample.smoothedEAR,
      timestamp_ms: sample.timestampMs,
      training_session_id: context.trainingSessionId,
    })
    previousUploadedSample = sample
  })

  return payloads
}

function buildAttentionPayloadFromSamples({
  completedAt,
  samples,
  summaryScope,
  windows,
}: {
  completedAt: string | null
  samples: SessionAttentionSample[]
  summaryScope: 'GAME' | 'SESSION'
  windows: AttentionWindowPayload[]
}): SessionAttentionUploadPayload | null {
  const flowState = readTrainingFlowState()

  if (!flowState && samples.length === 0) {
    return null
  }

  const summaryContextSample = summaryScope === 'GAME' ? samples[0] : undefined
  const sessionSummary = createAttentionSummaryPayload(
    windows,
    summaryScope,
    createAttentionContext(summaryContextSample),
  )
  const firstSample = samples[0]
  const startedAt = new Date(firstSample?.timestampMs ?? flowState?.startedAt ?? Date.now()).toISOString()

  return {
    childId: getAttentionChildId(),
    completedAt,
    createdAt: new Date().toISOString(),
    learningSessionId: flowState?.sessionId ?? 'A',
    samples: createAttentionSamplePayloads(samples),
    sessionSummary,
    startedAt,
    trainingSessionId: getAttentionTrainingSessionId(flowState),
    windows,
  }
}

export function appendAttentionSample(sample: SessionAttentionSample) {
  currentAttentionSamples = [...currentAttentionSamples, sample]
  currentAttentionUploadPayload = null
  isFinalAttentionSubmitted = false
}

export function buildAttentionUploadPayload() {
  const flowState = readTrainingFlowState()
  const windows = createAttentionWindows(currentAttentionSamples)
  const completedAt = flowState?.completedAt == null
    ? null
    : new Date(flowState.completedAt).toISOString()

  return buildAttentionPayloadFromSamples({
    completedAt,
    samples: currentAttentionSamples,
    summaryScope: 'SESSION',
    windows,
  })
}

export function buildAttentionAreaUploadPayload(areaId: AreaId) {
  const areaSamples = currentAttentionSamples.filter((sample) => sample.areaId === areaId)
  const windows = createAttentionWindows(areaSamples)
  const lastSample = areaSamples[areaSamples.length - 1]

  return buildAttentionPayloadFromSamples({
    completedAt: lastSample == null ? null : new Date(lastSample.timestampMs).toISOString(),
    samples: areaSamples,
    summaryScope: 'GAME',
    windows,
  })
}

export function isAttentionAreaSubmitted(areaId: AreaId) {
  return readTrainingFlowState()?.attentionSubmittedAreaIds.includes(areaId) ?? false
}

export function markAttentionAreaSubmitted(areaId: AreaId) {
  const flowState = readTrainingFlowState()

  if (!flowState || isAttentionAreaSubmitted(areaId)) {
    return
  }

  writeTrainingFlowState({
    ...flowState,
    attentionSubmittedAreaIds: [...flowState.attentionSubmittedAreaIds, areaId],
  })
}

export async function submitAttentionForArea(areaId: AreaId) {
  if (isAttentionAreaSubmitted(areaId)) {
    return null
  }

  const payload = buildAttentionAreaUploadPayload(areaId)

  if (!payload || (payload.samples.length === 0 && payload.windows.length === 0 && !payload.sessionSummary)) {
    markAttentionAreaSubmitted(areaId)
    return null
  }

  const response = await uploadAttentionBatch(payload.trainingSessionId, {
    samples: payload.samples,
    summaries: payload.sessionSummary ? [payload.sessionSummary] : [],
    windows: payload.windows,
  })
  markAttentionAreaSubmitted(areaId)
  return response
}

export function finalizeAttentionSession() {
  const sessionPayload = buildAttentionUploadPayload()
  currentAttentionUploadPayload = sessionPayload == null
    ? null
    : {
        ...sessionPayload,
        samples: [],
        windows: [],
      }

  return currentAttentionUploadPayload
}

export function getAttentionUploadPayload() {
  return currentAttentionUploadPayload
}

export async function submitFinalAttentionSummary() {
  if (isFinalAttentionSubmitted) {
    return null
  }

  const payload = getAttentionUploadPayload() ?? finalizeAttentionSession()

  if (!payload?.sessionSummary) {
    isFinalAttentionSubmitted = true
    return null
  }

  const response = await uploadAttentionBatch(payload.trainingSessionId, {
    samples: [],
    summaries: [payload.sessionSummary],
    windows: [],
  })
  isFinalAttentionSubmitted = true
  return response
}

export function clearAttentionMonitoring() {
  currentAttentionSamples = []
  currentAttentionUploadPayload = null
  isFinalAttentionSubmitted = false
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
  clearAttentionMonitoring()
}

function readTrainingFlowState(): TrainingFlowState | null {
  const rawState = sessionStorage.getItem(TRAINING_FLOW_STORAGE_KEY)

  if (!rawState) {
    return null
  }

  try {
    const parsedState = JSON.parse(rawState) as TrainingFlowState

    return {
      ...parsedState,
      attentionSubmittedAreaIds: parsedState.attentionSubmittedAreaIds ?? [],
    }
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
    }))
}
