import { File, Paths } from 'expo-file-system';

import {
  getTrainingArea,
  type TrainingAreaId,
  type TrainingGameId,
} from '@/src/entities/training-game';

import {
  ATTENTION_MODEL_VERSION,
  ATTENTION_SCORING_VERSION,
  createAttentionSummaryPayload,
  createAttentionWindowPayload,
} from '../../attention-monitoring/model/attentionWindow';
import { resetCompletedRewardProgress } from '../../reward/model/rewardProgress';
import { completeTrainingSession, saveGameResults } from '../api';
import { toBackendTimestamp } from './resultTiming';
import type { AttentionInferenceSource } from '../../attention-monitoring/model/attentionInference';
import type { AttentionRuntimeLabel } from '../../attention-monitoring/model/attentionRuntimeModel';
import type {
  AttentionDisplayStatus,
  AttentionSamplePayload,
  AttentionFrameSample,
  AttentionSummaryPayload,
  AttentionWindowPayload,
} from '../../attention-monitoring/model/types';
import type {
  AgeSession,
  BackendGameType,
  BackendTrainingGame,
  FaceRecognitionResult,
  GameProblemResult,
  LearningSessionId,
  LearningSessionSelection,
  TrainingSessionNo,
  TrainingSessionStartResponse,
} from '../types';

export const TRAINING_FLOW_AREA_ORDER: TrainingAreaId[] = [
  'attention',
  'memory',
  'language',
  'problem-solving',
];

const SESSION_NO_BY_ID: Record<LearningSessionId, TrainingSessionNo> = {
  A: 1,
  B: 2,
  C: 3,
};

const BACKEND_GAME_TYPE_BY_TRAINING_GAME_ID: Record<TrainingGameId, BackendGameType> = {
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
};

export type TrainingFlowState = {
  areaOrder: TrainingAreaId[];
  attentionSubmittedAreaIds: TrainingAreaId[];
  backendCompletedAt: number | null;
  completedAreaIds: TrainingAreaId[];
  completedAt: number | null;
  games: BackendTrainingGame[];
  pendingGameResultsByArea: Partial<Record<TrainingAreaId, GameProblemResult[]>>;
  sessionGameResultSubmittedIds: number[];
  sessionId: LearningSessionId;
  sessionNo: TrainingSessionNo;
  startedAt: number;
  trainingSessionId: number;
};

export type PrivacyConsentState = {
  acceptedAt: number;
  version: string;
};

type PersistedSessionFlowState = {
  affiliation: string | null;
  ageSession: AgeSession | null;
  attentionUploadPayload: SessionAttentionUploadPayload | null;
  faceRecognitionResult: FaceRecognitionResult | null;
  learningSessionSelection: LearningSessionSelection | null;
  privacyConsent: PrivacyConsentState | null;
  trainingFlow: TrainingFlowState | null;
};

const STORAGE_FILE_NAME = 'student-session-flow.json';
export const PRIVACY_CONSENT_VERSION = 'student-app-privacy-v1';
const persistedState = readPersistedSessionFlowState();

let currentAffiliation: string | null = persistedState.affiliation;
let currentAgeSession: AgeSession | null = persistedState.ageSession;
let currentLearningSessionSelection: LearningSessionSelection | null =
  persistedState.learningSessionSelection;
let currentFaceRecognitionResult: FaceRecognitionResult | null =
  persistedState.faceRecognitionResult;
let currentPrivacyConsent: PrivacyConsentState | null = persistedState.privacyConsent;
let currentTrainingFlow: TrainingFlowState | null = persistedState.trainingFlow;

export type SessionAttentionSample = AttentionFrameSample & {
  areaId: TrainingAreaId;
  displayStatus: AttentionDisplayStatus;
  gameId: TrainingGameId;
  inferenceSource?: AttentionInferenceSource;
  modelPredictionLabel?: string | null;
  modelUsedFeatureCount?: number | null;
  resultOrderNo?: number | null;
  runtimeStatus: AttentionRuntimeLabel;
  sessionId: LearningSessionId;
  timestamp: string;
};

export type SessionAttentionUploadPayload = {
  childId: string;
  completedAt: string | null;
  createdAt: string;
  learningSessionId: LearningSessionId;
  samples: AttentionSamplePayload[];
  sessionSummary: AttentionSummaryPayload | null;
  startedAt: string;
  trainingSessionId: string;
  windows: AttentionWindowPayload[];
};

let currentAttentionSamples: SessionAttentionSample[] = [];
let currentAttentionUploadPayload: SessionAttentionUploadPayload | null =
  persistedState.attentionUploadPayload;
let currentAttentionResultOrderNoByArea: Partial<Record<TrainingAreaId, number | null>> = {};
let hasRecoveredInterruptedTrainingAttempt = false;

const ATTENTION_SAMPLE_UPLOAD_INTERVAL_MS = 500;

recoverInterruptedTrainingAttemptOnLaunch();

export type TrainingFlowCompletionTarget =
  | {
      nextAreaId: TrainingAreaId;
      status: 'next-area';
    }
  | {
      status: 'all-complete';
    };

export function saveAgeSession(session: AgeSession) {
  resetCompletedRewardProgress();
  currentAffiliation = normalizeAffiliation(session.affiliation);
  currentAgeSession = session;
  currentLearningSessionSelection = null;
  currentFaceRecognitionResult = null;
  currentTrainingFlow = null;
  clearAttentionMonitoring();
  persistSessionFlowState();
}

export function getAgeSession() {
  return currentAgeSession;
}

export function saveAffiliation(affiliation: string | null) {
  currentAffiliation = normalizeAffiliation(affiliation);
  persistSessionFlowState();
}

export function getSavedAffiliation() {
  return currentAffiliation;
}

export function clearAgeSession() {
  currentAgeSession = null;
  currentLearningSessionSelection = null;
  currentFaceRecognitionResult = null;
  currentTrainingFlow = null;
  clearAttentionMonitoring();
  persistSessionFlowState();
}

export function savePrivacyConsent() {
  currentPrivacyConsent = {
    acceptedAt: Date.now(),
    version: PRIVACY_CONSENT_VERSION,
  };
  persistSessionFlowState();
}

export function getPrivacyConsent() {
  return currentPrivacyConsent;
}

export function hasActivePrivacyConsent() {
  return currentPrivacyConsent?.version === PRIVACY_CONSENT_VERSION;
}

export function clearPrivacyConsent() {
  currentPrivacyConsent = null;
  persistSessionFlowState();
}

export function getTrainingSessionNo(sessionId: LearningSessionId) {
  return SESSION_NO_BY_ID[sessionId];
}

export function saveLearningSessionSelection(
  sessionId: LearningSessionId,
  backendSession: TrainingSessionStartResponse,
  options: { startedAt?: number | null } = {},
) {
  resetCompletedRewardProgress();
  const completedSessionGameIds = backendSession.completedSessionGameIds ?? [];
  const completedAreaIds = deriveCompletedAreaIdsFromSessionGames(
    backendSession.games,
    completedSessionGameIds,
  );
  const startedAt = Number.isFinite(options.startedAt)
    ? Number(options.startedAt)
    : Date.now();

  currentLearningSessionSelection = {
    backendSession,
    selectedAt: Date.now(),
    sessionId,
  };
  currentFaceRecognitionResult = null;
  currentTrainingFlow = {
    areaOrder: [...TRAINING_FLOW_AREA_ORDER],
    attentionSubmittedAreaIds: [],
    backendCompletedAt: null,
    completedAreaIds,
    completedAt: null,
    games: backendSession.games,
    pendingGameResultsByArea: {},
    sessionGameResultSubmittedIds: completedSessionGameIds,
    sessionId,
    sessionNo: backendSession.sessionNo,
    startedAt,
    trainingSessionId: backendSession.trainingSessionId,
  };
  clearAttentionMonitoring();
  persistSessionFlowState();
}

export function hasCompletedAllBackendSessionGames(
  backendSession: TrainingSessionStartResponse,
) {
  const sessionGameIds = backendSession.games
    .map((game) => game.sessionGameId)
    .filter((sessionGameId) => Number.isFinite(sessionGameId));

  if (sessionGameIds.length === 0) {
    return false;
  }

  const completedSessionGameIds = new Set(backendSession.completedSessionGameIds ?? []);

  return sessionGameIds.every((sessionGameId) =>
    completedSessionGameIds.has(sessionGameId),
  );
}

export function hasCompletedAllTrainingFlowGames(trainingFlow: TrainingFlowState | null) {
  if (!trainingFlow || trainingFlow.games.length === 0) {
    return false;
  }

  const submittedSessionGameIds = new Set(trainingFlow.sessionGameResultSubmittedIds);

  return trainingFlow.games.every((game) =>
    submittedSessionGameIds.has(game.sessionGameId),
  );
}

export function completeRecoveredTrainingFlow() {
  if (!currentTrainingFlow) {
    return;
  }

  currentTrainingFlow = {
    ...currentTrainingFlow,
    completedAreaIds: [...currentTrainingFlow.areaOrder],
    completedAt: currentTrainingFlow.completedAt ?? Date.now(),
  };
  persistSessionFlowState();
}

export function getLearningSessionSelection() {
  return currentLearningSessionSelection;
}

export function clearLearningSessionSelection() {
  resetCompletedRewardProgress();
  currentLearningSessionSelection = null;
  currentTrainingFlow = null;
  clearAttentionMonitoring();
  persistSessionFlowState();
}

export function saveFaceRecognitionResult(result: FaceRecognitionResult) {
  currentFaceRecognitionResult = result;
  persistSessionFlowState();
}

export function getFaceRecognitionResult() {
  return currentFaceRecognitionResult;
}

export function clearFaceRecognitionResult() {
  currentFaceRecognitionResult = null;
  persistSessionFlowState();
}

function recoverInterruptedTrainingAttemptOnLaunch() {
  if (hasRecoveredInterruptedTrainingAttempt) {
    return;
  }

  hasRecoveredInterruptedTrainingAttempt = true;

  if (!currentTrainingFlow || currentTrainingFlow.completedAt) {
    return;
  }

  const activeAreaId = currentTrainingFlow.areaOrder[currentTrainingFlow.completedAreaIds.length];

  if (!activeAreaId) {
    return;
  }

  const nextPendingGameResultsByArea = {
    ...currentTrainingFlow.pendingGameResultsByArea,
  };
  delete nextPendingGameResultsByArea[activeAreaId];

  currentTrainingFlow = {
    ...currentTrainingFlow,
    pendingGameResultsByArea: nextPendingGameResultsByArea,
  };
  currentFaceRecognitionResult = null;
  currentAttentionSamples = currentAttentionSamples.filter(sample => sample.areaId !== activeAreaId);
  currentAttentionUploadPayload = null;
  currentAttentionResultOrderNoByArea = {
    ...currentAttentionResultOrderNoByArea,
    [activeAreaId]: null,
  };

  persistSessionFlowState();
}

const getAttentionChildId = () =>
  String(
    currentLearningSessionSelection?.backendSession.childId ??
      currentAgeSession?.childId ??
      0,
  );

const getTrainingSessionId = () => {
  if (!currentTrainingFlow) {
    return 'student-app-session-unknown';
  }

  return String(currentTrainingFlow.trainingSessionId);
};

const getAttentionBackendGame = (sample?: SessionAttentionSample) => {
  if (!currentTrainingFlow || !sample) {
    return null;
  }

  const gameType = BACKEND_GAME_TYPE_BY_TRAINING_GAME_ID[sample.gameId];

  return currentTrainingFlow.games.find((game) => game.gameType === gameType) ?? null;
};

const createAttentionContext = (sample?: SessionAttentionSample) => {
  const backendGame = getAttentionBackendGame(sample);

  return {
    trainingSessionId: getTrainingSessionId(),
    sessionGameId: backendGame == null ? null : String(backendGame.sessionGameId),
    problemResultId: null,
    resultOrderNo: sample?.resultOrderNo ?? null,
    childId: getAttentionChildId(),
    domainId: typeof backendGame?.domainId === 'number' ? String(backendGame.domainId) : null,
    gameId: backendGame == null ? null : String(backendGame.gameId),
  };
};

const createAttentionWindows = (
  samples: SessionAttentionSample[],
): AttentionWindowPayload[] => {
  const windows: AttentionWindowPayload[] = [];
  const sortedSamples = [...samples].sort((a, b) => a.timestampMs - b.timestampMs);
  let windowSamples: SessionAttentionSample[] = [];

  sortedSamples.forEach((sample) => {
    const first = windowSamples[0];
    const shouldStartNextWindow =
      first != null &&
      (sample.areaId !== first.areaId ||
        sample.gameId !== first.gameId ||
        sample.resultOrderNo !== first.resultOrderNo ||
        sample.timestampMs - first.timestampMs >= 1000);

    if (shouldStartNextWindow) {
      const payload = createAttentionWindowPayload(
        windowSamples,
        createAttentionContext(first),
      );
      if (payload) {
        windows.push(payload);
      }
      windowSamples = [];
    }

    windowSamples.push(sample);
  });

  if (windowSamples.length > 0) {
    const payload = createAttentionWindowPayload(
      windowSamples,
      createAttentionContext(windowSamples[0]),
    );
    if (payload) {
      windows.push(payload);
    }
  }

  return windows;
};

const createAttentionSamplePayloads = (
  samples: SessionAttentionSample[],
  minIntervalMs = ATTENTION_SAMPLE_UPLOAD_INTERVAL_MS,
): AttentionSamplePayload[] => {
  const payloads: AttentionSamplePayload[] = [];
  const sortedSamples = [...samples].sort((a, b) => a.timestampMs - b.timestampMs);
  let previousUploadedSample: SessionAttentionSample | null = null;

  sortedSamples.forEach((sample) => {
    const previousSample = previousUploadedSample;
    const isSameUploadSeries =
      previousSample != null &&
      sample.areaId === previousSample.areaId &&
      sample.gameId === previousSample.gameId;

    if (
      isSameUploadSeries &&
      previousSample != null &&
      sample.timestampMs - previousSample.timestampMs < minIntervalMs
    ) {
      return;
    }

    const context = createAttentionContext(sample);
    const createdAt = toBackendTimestamp(Date.now());
    const sampledAt = toBackendTimestamp(sample.timestampMs);

    const payload: AttentionSamplePayload = {
      training_session_id: context.trainingSessionId,
      session_game_id: context.sessionGameId,
      problem_result_id: context.problemResultId,
      result_order_no: sample.resultOrderNo ?? null,
      child_id: context.childId,
      domain_id: context.domainId,
      game_id: context.gameId,
      sampled_at: sampledAt,
      timestamp_ms: sample.timestampMs,
      attention_state: sample.attentionState,
      runtime_status: sample.runtimeStatus,
      display_status: sample.displayStatus,
      inference_source: sample.inferenceSource ?? null,
      face_present: sample.facePresent,
      face_count: sample.faceCount,
      selected_face_area: sample.selectedFaceArea,
      face_centered_score: sample.faceCenteredScore,
      confidence: sample.confidence,
      landmarks_count: sample.landmarksCount,
      avg_ear: sample.avgEAR,
      smoothed_ear: sample.smoothedEAR,
      baseline_ear: sample.baselineEAR,
      ear_ratio: sample.earRatio,
      gaze_deviation: sample.gazeDeviation,
      gaze_center_score: sample.gazeCenterScore,
      gaze_centered: sample.gazeCentered,
      head_yaw: sample.headPose.yaw ?? null,
      head_pitch: sample.headPose.pitch ?? null,
      head_roll: sample.headPose.roll ?? null,
      head_delta_yaw: sample.headDelta.yaw ?? null,
      head_delta_pitch: sample.headDelta.pitch ?? null,
      head_delta_roll: sample.headDelta.roll ?? null,
      head_away: sample.headAway,
      head_stable_score: sample.headStableScore,
      brightness_mean: sample.brightnessMean,
      brightness_std: sample.brightnessStd,
      frame_motion: sample.opticalFlowMean ?? sample.landmarkJitterScore,
      blur_score: sample.blurScore,
      optical_flow_mean: sample.opticalFlowMean,
      optical_flow_std: sample.opticalFlowStd,
      landmark_jitter_score: sample.landmarkJitterScore,
      occlusion_score: sample.occlusionScore,
      input_quality_score: sample.inputQualityScore,
      eye_open_score: sample.eyeOpenScore,
      motion_stable_score: sample.motionStableScore,
      engagement_score: sample.engagementScore,
      reason_codes: sample.reasonCodes,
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
      scoring_version: ATTENTION_SCORING_VERSION,
      model_version: ATTENTION_MODEL_VERSION,
      created_at: createdAt,
    };
    payloads.push(payload);
    previousUploadedSample = sample;
  });

  return payloads;
};

const buildAttentionPayloadFromSamples = ({
  completedAt,
  samples,
  summaryScope,
  windows,
}: {
  completedAt: string | null;
  samples: SessionAttentionSample[];
  summaryScope: 'GAME' | 'SESSION';
  windows: AttentionWindowPayload[];
}): SessionAttentionUploadPayload | null => {
  const flowState = currentTrainingFlow;

  if (!flowState && samples.length === 0) {
    return null;
  }

  const summaryContextSample =
    summaryScope === 'GAME' ? samples[0] : undefined;
  const sessionSummary = createAttentionSummaryPayload(
    windows,
    summaryScope,
    createAttentionContext(summaryContextSample),
  );
  const learningSessionId =
    flowState?.sessionId ?? currentLearningSessionSelection?.sessionId ?? 'A';
  const firstSample = samples[0];
  const startedAt = toBackendTimestamp(
    firstSample?.timestampMs ??
      flowState?.startedAt ??
      currentLearningSessionSelection?.selectedAt ??
      Date.now(),
  );

  return {
    childId: getAttentionChildId(),
    completedAt,
    createdAt: toBackendTimestamp(Date.now()),
    learningSessionId,
    samples: createAttentionSamplePayloads(samples),
    sessionSummary,
    startedAt,
    trainingSessionId: getTrainingSessionId(),
    windows,
  };
};

export function appendAttentionSample(sample: SessionAttentionSample) {
  currentAttentionSamples = [
    ...currentAttentionSamples,
    {
      ...sample,
      resultOrderNo:
        sample.resultOrderNo ?? currentAttentionResultOrderNoByArea[sample.areaId] ?? null,
    },
  ];
  currentAttentionUploadPayload = null;
}

export function setActiveAttentionResultOrderNo(
  areaId: TrainingAreaId,
  resultOrderNo: number | null,
) {
  currentAttentionResultOrderNoByArea = {
    ...currentAttentionResultOrderNoByArea,
    [areaId]: resultOrderNo,
  };
}

export function getAttentionSamples() {
  return currentAttentionSamples;
}

export function buildAttentionUploadPayload(): SessionAttentionUploadPayload | null {
  const flowState = currentTrainingFlow;
  const windows = createAttentionWindows(currentAttentionSamples);
  const completedAt = flowState?.completedAt == null
    ? null
    : toBackendTimestamp(flowState.completedAt);

  return buildAttentionPayloadFromSamples({
    completedAt,
    samples: currentAttentionSamples,
    summaryScope: 'SESSION',
    windows,
  });
}

export function buildAttentionAreaUploadPayload(
  areaId: TrainingAreaId,
): SessionAttentionUploadPayload | null {
  const areaSamples = currentAttentionSamples.filter(sample => sample.areaId === areaId);
  const windows = createAttentionWindows(areaSamples);
  const lastSample = areaSamples[areaSamples.length - 1];

  return buildAttentionPayloadFromSamples({
    completedAt: lastSample == null ? null : toBackendTimestamp(lastSample.timestampMs),
    samples: areaSamples,
    summaryScope: 'GAME',
    windows,
  });
}

export function finalizeAttentionSession() {
  const sessionPayload = buildAttentionUploadPayload();
  const submittedAreaIds = currentTrainingFlow?.attentionSubmittedAreaIds ?? [];
  const fallbackSamples = currentAttentionSamples.filter(
    sample => !submittedAreaIds.includes(sample.areaId),
  );
  const fallbackWindows = createAttentionWindows(fallbackSamples);
  currentAttentionUploadPayload = sessionPayload == null
    ? null
    : {
        ...sessionPayload,
        samples: createAttentionSamplePayloads(fallbackSamples),
        windows: fallbackWindows,
      };
  persistSessionFlowState();

  return currentAttentionUploadPayload;
}

export function getAttentionUploadPayload() {
  return currentAttentionUploadPayload;
}

export function isAttentionAreaSubmitted(areaId: TrainingAreaId) {
  return currentTrainingFlow?.attentionSubmittedAreaIds.includes(areaId) ?? false;
}

export function markAttentionAreaSubmitted(areaId: TrainingAreaId) {
  if (!currentTrainingFlow || isAttentionAreaSubmitted(areaId)) {
    return;
  }

  currentTrainingFlow = {
    ...currentTrainingFlow,
    attentionSubmittedAreaIds: [
      ...currentTrainingFlow.attentionSubmittedAreaIds,
      areaId,
    ],
  };
  persistSessionFlowState();
}

export function clearAttentionMonitoring() {
  currentAttentionSamples = [];
  currentAttentionUploadPayload = null;
}

export function getTrainingFlowState() {
  return currentTrainingFlow;
}

export function getActiveTrainingAreaId() {
  if (!currentTrainingFlow || currentTrainingFlow.completedAt) {
    return null;
  }

  return currentTrainingFlow.areaOrder[currentTrainingFlow.completedAreaIds.length] ?? null;
}

export function isTrainingAreaPlayable(areaId: TrainingAreaId) {
  if (!currentTrainingFlow) {
    return true;
  }

  if (currentTrainingFlow.completedAt) {
    return false;
  }

  const activeAreaId = getActiveTrainingAreaId();

  return activeAreaId === areaId;
}

export function getAssignedTrainingGame(areaId: TrainingAreaId) {
  if (!currentTrainingFlow) {
    return null;
  }

  return getTrainingArea(areaId).games.find((game) => {
    const gameType = BACKEND_GAME_TYPE_BY_TRAINING_GAME_ID[game.id];

    return currentTrainingFlow?.games.some((backendGame) => backendGame.gameType === gameType);
  }) ?? null;
}

export function getAssignedBackendTrainingGame(areaId: TrainingAreaId) {
  if (!currentTrainingFlow) {
    return null;
  }

  const assignedGame = getAssignedTrainingGame(areaId);

  if (!assignedGame) {
    return null;
  }

  const gameType = BACKEND_GAME_TYPE_BY_TRAINING_GAME_ID[assignedGame.id];

  return currentTrainingFlow.games.find((game) => game.gameType === gameType) ?? null;
}

function deriveCompletedAreaIdsFromSessionGames(
  backendGames: BackendTrainingGame[],
  completedSessionGameIds: number[],
) {
  if (completedSessionGameIds.length === 0) {
    return [];
  }

  const completedSessionGameIdSet = new Set(completedSessionGameIds);

  return TRAINING_FLOW_AREA_ORDER.filter((areaId) => {
    const area = getTrainingArea(areaId);

    return area.games.some((game) => {
      const backendGameType = BACKEND_GAME_TYPE_BY_TRAINING_GAME_ID[game.id];
      const backendGame = backendGames.find(
        (candidate) => candidate.gameType === backendGameType,
      );

      return backendGame != null && completedSessionGameIdSet.has(backendGame.sessionGameId);
    });
  });
}

export function getBackendTrainingGamePayload(areaId: TrainingAreaId) {
  const backendGame = getAssignedBackendTrainingGame(areaId);

  return backendGame?.levels[0]?.payload ?? null;
}

export function getBackendTrainingGameLevels(areaId: TrainingAreaId) {
  const backendGame = getAssignedBackendTrainingGame(areaId);

  return backendGame?.levels ?? [];
}

export function saveAssignedTrainingGameResults(
  areaId: TrainingAreaId,
  results: GameProblemResult[],
) {
  if (!currentTrainingFlow) {
    return;
  }

  currentTrainingFlow = {
    ...currentTrainingFlow,
    pendingGameResultsByArea: {
      ...currentTrainingFlow.pendingGameResultsByArea,
      [areaId]: results,
    },
  };
  persistSessionFlowState();
}

export async function submitAssignedTrainingGameResults(
  areaId: TrainingAreaId,
  results?: GameProblemResult[],
) {
  if (!currentTrainingFlow) {
    return null;
  }

  const backendGame = getAssignedBackendTrainingGame(areaId);

  if (!backendGame) {
    return null;
  }

  if (currentTrainingFlow.sessionGameResultSubmittedIds.includes(backendGame.sessionGameId)) {
    return null;
  }

  const gameResults = normalizeGameResults(
    results ?? currentTrainingFlow.pendingGameResultsByArea[areaId] ?? [],
  );
  const response = await saveGameResults({
    gameId: backendGame.gameId,
    results: gameResults,
    sessionGameId: backendGame.sessionGameId,
    trainingSessionId: currentTrainingFlow.trainingSessionId,
  });
  currentTrainingFlow = {
    ...currentTrainingFlow,
    pendingGameResultsByArea: {
      ...currentTrainingFlow.pendingGameResultsByArea,
      [areaId]: gameResults,
    },
    sessionGameResultSubmittedIds: [
      ...currentTrainingFlow.sessionGameResultSubmittedIds,
      backendGame.sessionGameId,
    ],
  };
  persistSessionFlowState();

  return response;
}

export async function completeBackendTrainingSession({
  totalDurationSeconds: requestedTotalDurationSeconds,
}: { totalDurationSeconds?: number | null } = {}) {
  if (!currentTrainingFlow || currentTrainingFlow.backendCompletedAt) {
    return null;
  }

  const elapsedMs =
    (currentTrainingFlow.completedAt ?? Date.now()) - currentTrainingFlow.startedAt;
  const totalDurationSeconds = requestedTotalDurationSeconds === undefined
    ? Math.max(0, Math.round(elapsedMs / 1000))
    : requestedTotalDurationSeconds;
  const response = await completeTrainingSession(
    currentTrainingFlow.trainingSessionId,
    totalDurationSeconds,
  );

  currentTrainingFlow = {
    ...currentTrainingFlow,
    backendCompletedAt: Date.now(),
  };
  persistSessionFlowState();

  return response;
}

export function completeTrainingArea(areaId: TrainingAreaId): TrainingFlowCompletionTarget {
  if (!currentTrainingFlow) {
    return { status: 'all-complete' };
  }

  if (currentTrainingFlow.completedAt) {
    return { status: 'all-complete' };
  }

  const activeAreaId = getActiveTrainingAreaId();

  if (activeAreaId !== areaId) {
    const nextAreaId = activeAreaId ?? currentTrainingFlow.areaOrder[0];

    return nextAreaId
      ? { nextAreaId, status: 'next-area' }
      : { status: 'all-complete' };
  }

  const nextCompletedAreaIds = [...currentTrainingFlow.completedAreaIds, areaId];

  if (nextCompletedAreaIds.length >= currentTrainingFlow.areaOrder.length) {
    currentTrainingFlow = {
      ...currentTrainingFlow,
      completedAreaIds: nextCompletedAreaIds,
      completedAt: Date.now(),
    };
    persistSessionFlowState();
    finalizeAttentionSession();

    return { status: 'all-complete' };
  }

  currentTrainingFlow = {
    ...currentTrainingFlow,
    completedAreaIds: nextCompletedAreaIds,
  };
  persistSessionFlowState();

  const nextAreaId = currentTrainingFlow.areaOrder[nextCompletedAreaIds.length];

  return {
    nextAreaId,
    status: 'next-area',
  };
}

export function clearSessionFlow() {
  resetCompletedRewardProgress();
  currentAgeSession = null;
  currentLearningSessionSelection = null;
  currentFaceRecognitionResult = null;
  currentTrainingFlow = null;
  clearAttentionMonitoring();
  persistSessionFlowState();
}

function normalizeGameResults(results: GameProblemResult[]) {
  const uniqueResults = Array.from(
    results
      .reduce((resultMap, result) => {
        resultMap.set(result.orderNo, result);
        return resultMap;
      }, new Map<number, GameProblemResult>())
      .values(),
  );

  return uniqueResults
    .sort((first, second) => first.orderNo - second.orderNo)
    .map((result, index) => ({
      ...result,
      orderNo: index + 1,
    }));
}

function readPersistedSessionFlowState(): PersistedSessionFlowState {
  try {
    const file = getSessionFlowFile();

    if (!file.exists) {
      return createEmptyPersistedSessionFlowState();
    }

    const storedState = JSON.parse(file.textSync()) as Partial<PersistedSessionFlowState>;
    const restoredAffiliation =
      normalizeAffiliation(storedState.affiliation) ??
      normalizeAffiliation(storedState.ageSession?.affiliation ?? null);

    return {
      affiliation: restoredAffiliation,
      ageSession: storedState.ageSession ?? null,
      attentionUploadPayload: storedState.attentionUploadPayload ?? null,
      faceRecognitionResult: storedState.faceRecognitionResult ?? null,
      learningSessionSelection: storedState.learningSessionSelection ?? null,
      privacyConsent:
        storedState.privacyConsent?.version === PRIVACY_CONSENT_VERSION
          ? storedState.privacyConsent
          : null,
      trainingFlow: storedState.trainingFlow == null
        ? null
        : {
            ...storedState.trainingFlow,
            attentionSubmittedAreaIds:
              storedState.trainingFlow.attentionSubmittedAreaIds ?? [],
          },
    };
  } catch (error) {
    console.warn('[student-app] failed to restore session flow state', error);
    return createEmptyPersistedSessionFlowState();
  }
}

function persistSessionFlowState() {
  try {
    const file = getSessionFlowFile();

    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }

    file.write(
      JSON.stringify({
        affiliation: currentAffiliation,
        ageSession: currentAgeSession,
        attentionUploadPayload: currentAttentionUploadPayload,
        faceRecognitionResult: currentFaceRecognitionResult,
        learningSessionSelection: currentLearningSessionSelection,
        privacyConsent: currentPrivacyConsent,
        trainingFlow: currentTrainingFlow,
      }),
    );
  } catch (error) {
    console.warn('[student-app] failed to persist session flow state', error);
  }
}

function getSessionFlowFile() {
  return new File(Paths.document, STORAGE_FILE_NAME);
}

function createEmptyPersistedSessionFlowState(): PersistedSessionFlowState {
  return {
    affiliation: null,
    ageSession: null,
    attentionUploadPayload: null,
    faceRecognitionResult: null,
    learningSessionSelection: null,
    privacyConsent: null,
    trainingFlow: null,
  };
}

function normalizeAffiliation(affiliation: string | null | undefined) {
  const trimmedAffiliation = affiliation?.trim();

  return trimmedAffiliation ? trimmedAffiliation : null;
}
