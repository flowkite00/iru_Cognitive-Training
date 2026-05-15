import { File, Paths } from 'expo-file-system';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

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
  pendingAttentionUploads: PendingAttentionUpload[];
  privacyConsent: PrivacyConsentState | null;
  trainingFlow: TrainingFlowState | null;
};

const STORAGE_FILE_NAME = 'student-session-flow.json';
export const PRIVACY_CONSENT_VERSION = 'student-app-privacy-v1';
const persistedState = readPersistedSessionFlowState();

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

export type PendingAttentionUpload = {
  areaId: TrainingAreaId | null;
  createdAtMs: number;
  id: string;
  lastTriedAtMs: number | null;
  payload: SessionAttentionUploadPayload;
  retryCount: number;
};

export type SessionFlowStoreState = {
  affiliation: string | null;
  ageSession: AgeSession | null;
  attentionUploadPayload: SessionAttentionUploadPayload | null;
  faceRecognitionResult: FaceRecognitionResult | null;
  hasRecoveredInterruptedTrainingAttempt: boolean;
  learningSessionSelection: LearningSessionSelection | null;
  pendingAttentionUploads: PendingAttentionUpload[];
  privacyConsent: PrivacyConsentState | null;
  trainingFlow: TrainingFlowState | null;
};

const sessionFlowStore = createStore<SessionFlowStoreState>(() => ({
  affiliation: persistedState.affiliation,
  ageSession: persistedState.ageSession,
  attentionUploadPayload: persistedState.attentionUploadPayload,
  faceRecognitionResult: persistedState.faceRecognitionResult,
  hasRecoveredInterruptedTrainingAttempt: false,
  learningSessionSelection: persistedState.learningSessionSelection,
  pendingAttentionUploads: persistedState.pendingAttentionUploads,
  privacyConsent: persistedState.privacyConsent,
  trainingFlow: persistedState.trainingFlow,
}));

const getSessionFlowStoreState = () => sessionFlowStore.getState();

const updateSessionFlowStore = (
  updater: (state: SessionFlowStoreState) => Partial<SessionFlowStoreState>,
) => {
  sessionFlowStore.setState((state) => updater(state));
};

export function useSessionFlowStore<T>(selector: (state: SessionFlowStoreState) => T): T {
  return useStore(sessionFlowStore, selector);
}

let currentAttentionSamples: SessionAttentionSample[] = [];
let currentAttentionResultOrderNoByArea: Partial<Record<TrainingAreaId, number | null>> = {};
const inFlightSessionGameResultSubmissions = new Map<
  string,
  Promise<Awaited<ReturnType<typeof saveGameResults>> | null>
>();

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
  updateSessionFlowStore(() => ({
    affiliation: normalizeAffiliation(session.affiliation),
    ageSession: session,
    faceRecognitionResult: null,
    learningSessionSelection: null,
    trainingFlow: null,
  }));
  clearAttentionMonitoring();
  persistSessionFlowState();
}

export function getAgeSession() {
  return getSessionFlowStoreState().ageSession;
}

export function saveAffiliation(affiliation: string | null) {
  updateSessionFlowStore(() => ({ affiliation: normalizeAffiliation(affiliation) }));
  persistSessionFlowState();
}

export function getSavedAffiliation() {
  return getSessionFlowStoreState().affiliation;
}

export function clearAgeSession() {
  updateSessionFlowStore(() => ({
    ageSession: null,
    faceRecognitionResult: null,
    learningSessionSelection: null,
    trainingFlow: null,
  }));
  clearAttentionMonitoring();
  persistSessionFlowState();
}

export function savePrivacyConsent() {
  updateSessionFlowStore(() => ({
    privacyConsent: {
      acceptedAt: Date.now(),
      version: PRIVACY_CONSENT_VERSION,
    },
  }));
  persistSessionFlowState();
}

export function getPrivacyConsent() {
  return getSessionFlowStoreState().privacyConsent;
}

export function hasActivePrivacyConsent() {
  return getSessionFlowStoreState().privacyConsent?.version === PRIVACY_CONSENT_VERSION;
}

export function clearPrivacyConsent() {
  updateSessionFlowStore(() => ({ privacyConsent: null }));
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
  const areaOrder = deriveAreaOrderFromSessionGames(backendSession.games);
  const startedAt = Number.isFinite(options.startedAt)
    ? Number(options.startedAt)
    : Date.now();

  if (areaOrder.length === 0) {
    console.warn('[student-app] refusing to save training session without playable games', {
      trainingSessionId: backendSession.trainingSessionId,
    });
    clearLearningSessionSelection();
    return;
  }

  updateSessionFlowStore(() => ({
    faceRecognitionResult: null,
    learningSessionSelection: {
      backendSession,
      selectedAt: Date.now(),
      sessionId,
    },
    trainingFlow: {
      areaOrder,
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
    },
  }));
  clearAttentionMonitoring();
  persistSessionFlowState();
}

export function refreshLearningSessionSelectionFromBackend(
  sessionId: LearningSessionId,
  backendSession: TrainingSessionStartResponse,
) {
  const backendCompletedSessionGameIds = backendSession.completedSessionGameIds ?? [];
  const currentState = getSessionFlowStoreState();
  const currentTrainingFlow = currentState.trainingFlow;
  const isSameTrainingSession =
    currentTrainingFlow?.trainingSessionId === backendSession.trainingSessionId;
  const sessionGameResultSubmittedIds = isSameTrainingSession
    ? Array.from(new Set([
        ...currentTrainingFlow.sessionGameResultSubmittedIds,
        ...backendCompletedSessionGameIds,
      ]))
    : backendCompletedSessionGameIds;
  const completedAreaIds = deriveCompletedAreaIdsFromSessionGames(
    backendSession.games,
    sessionGameResultSubmittedIds,
  );
  const areaOrder = deriveAreaOrderFromSessionGames(backendSession.games);

  if (areaOrder.length === 0) {
    console.warn('[student-app] refusing to refresh training session without playable games', {
      trainingSessionId: backendSession.trainingSessionId,
    });
    clearLearningSessionSelection();
    return;
  }

  if (
    isSameTrainingSession &&
    currentTrainingFlow.sessionNo === backendSession.sessionNo &&
    areArraysEqual(currentTrainingFlow.areaOrder, areaOrder) &&
    areArraysEqual(currentTrainingFlow.completedAreaIds, completedAreaIds) &&
    areArraysEqual(
      currentTrainingFlow.sessionGameResultSubmittedIds,
      sessionGameResultSubmittedIds,
    ) &&
    areBackendTrainingGamesEqual(currentTrainingFlow.games, backendSession.games)
  ) {
    return;
  }

  updateSessionFlowStore((state) => {
    const existingTrainingFlow = state.trainingFlow;
    const isSameTrainingSession =
      existingTrainingFlow?.trainingSessionId === backendSession.trainingSessionId;
    const sessionGameResultSubmittedIds = isSameTrainingSession
      ? Array.from(new Set([
          ...existingTrainingFlow.sessionGameResultSubmittedIds,
          ...backendCompletedSessionGameIds,
        ]))
      : backendCompletedSessionGameIds;
    const completedAreaIds = deriveCompletedAreaIdsFromSessionGames(
      backendSession.games,
      sessionGameResultSubmittedIds,
    );
    const areaOrder = deriveAreaOrderFromSessionGames(backendSession.games);

    if (areaOrder.length === 0) {
      return {
        learningSessionSelection: null,
        trainingFlow: null,
      };
    }

    return {
      learningSessionSelection: {
        backendSession,
        selectedAt: state.learningSessionSelection?.selectedAt ?? Date.now(),
        sessionId,
      },
      trainingFlow: {
        areaOrder,
        attentionSubmittedAreaIds: isSameTrainingSession
          ? existingTrainingFlow.attentionSubmittedAreaIds
          : [],
        backendCompletedAt: isSameTrainingSession
          ? existingTrainingFlow.backendCompletedAt
          : null,
        completedAreaIds,
        completedAt: isSameTrainingSession
          ? existingTrainingFlow.completedAt
          : null,
        games: backendSession.games,
        pendingGameResultsByArea: isSameTrainingSession
          ? existingTrainingFlow.pendingGameResultsByArea
          : {},
        sessionGameResultSubmittedIds,
        sessionId,
        sessionNo: backendSession.sessionNo,
        startedAt: isSameTrainingSession
          ? existingTrainingFlow.startedAt
          : Date.now(),
        trainingSessionId: backendSession.trainingSessionId,
      },
    };
  });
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

export function hasPlayableBackendSessionGames(
  backendSession: TrainingSessionStartResponse,
) {
  return deriveAreaOrderFromSessionGames(backendSession.games).length > 0;
}

function areArraysEqual<T extends number | string>(left: T[], right: T[]) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function areBackendTrainingGamesEqual(left: BackendTrainingGame[], right: BackendTrainingGame[]) {
  return left.length === right.length && left.every((leftGame, index) => {
    const rightGame = right[index];

    return rightGame != null &&
      leftGame.sessionGameId === rightGame.sessionGameId &&
      leftGame.domainId === rightGame.domainId &&
      leftGame.gameId === rightGame.gameId &&
      leftGame.gameOrder === rightGame.gameOrder &&
      leftGame.gameType === rightGame.gameType &&
      leftGame.levels.length === rightGame.levels.length &&
      leftGame.levels.every((leftLevel, levelIndex) => {
        const rightLevel = rightGame.levels[levelIndex];

        return rightLevel != null &&
          leftLevel.difficultyLevel === rightLevel.difficultyLevel &&
          leftLevel.problemCount === rightLevel.problemCount &&
          areBackendPayloadsEqual(leftLevel.payload, rightLevel.payload);
      });
  });
}

function areBackendPayloadsEqual(left: unknown, right: unknown) {
  try {
    return JSON.stringify(left) === JSON.stringify(right);
  } catch {
    return false;
  }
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
  const trainingFlow = getSessionFlowStoreState().trainingFlow;

  if (!trainingFlow) {
    return;
  }

  updateSessionFlowStore(() => ({
    trainingFlow: {
      ...trainingFlow,
      completedAreaIds: [...trainingFlow.areaOrder],
      completedAt: trainingFlow.completedAt ?? Date.now(),
    },
  }));
  persistSessionFlowState();
}

export function getLearningSessionSelection() {
  return getSessionFlowStoreState().learningSessionSelection;
}

export function clearLearningSessionSelection() {
  resetCompletedRewardProgress();
  updateSessionFlowStore(() => ({
    learningSessionSelection: null,
    trainingFlow: null,
  }));
  clearAttentionMonitoring();
  persistSessionFlowState();
}

export function saveFaceRecognitionResult(result: FaceRecognitionResult) {
  updateSessionFlowStore(() => ({ faceRecognitionResult: result }));
  persistSessionFlowState();
}

export function getFaceRecognitionResult() {
  return getSessionFlowStoreState().faceRecognitionResult;
}

export function clearFaceRecognitionResult() {
  updateSessionFlowStore(() => ({ faceRecognitionResult: null }));
  persistSessionFlowState();
}

function recoverInterruptedTrainingAttemptOnLaunch() {
  const state = getSessionFlowStoreState();
  const trainingFlow = state.trainingFlow;

  if (state.hasRecoveredInterruptedTrainingAttempt) {
    return;
  }

  updateSessionFlowStore(() => ({ hasRecoveredInterruptedTrainingAttempt: true }));

  if (!trainingFlow || trainingFlow.completedAt) {
    return;
  }

  const activeAreaId = trainingFlow.areaOrder[trainingFlow.completedAreaIds.length];

  if (!activeAreaId) {
    return;
  }

  const nextPendingGameResultsByArea = {
    ...trainingFlow.pendingGameResultsByArea,
  };
  delete nextPendingGameResultsByArea[activeAreaId];

  updateSessionFlowStore(() => ({
    attentionUploadPayload: null,
    faceRecognitionResult: null,
    trainingFlow: {
      ...trainingFlow,
      pendingGameResultsByArea: nextPendingGameResultsByArea,
    },
  }));
  currentAttentionSamples = currentAttentionSamples.filter(sample => sample.areaId !== activeAreaId);
  currentAttentionResultOrderNoByArea = {
    ...currentAttentionResultOrderNoByArea,
    [activeAreaId]: null,
  };

  persistSessionFlowState();
}

const getAttentionChildId = () =>
  String(
    getSessionFlowStoreState().learningSessionSelection?.backendSession.childId ??
      getSessionFlowStoreState().ageSession?.childId ??
      0,
  );

const getTrainingSessionId = () => {
  const trainingFlow = getSessionFlowStoreState().trainingFlow;

  if (!trainingFlow) {
    return 'student-app-session-unknown';
  }

  return String(trainingFlow.trainingSessionId);
};

const getAttentionBackendGame = (sample?: SessionAttentionSample) => {
  const trainingFlow = getSessionFlowStoreState().trainingFlow;

  if (!trainingFlow || !sample) {
    return null;
  }

  const gameType = BACKEND_GAME_TYPE_BY_TRAINING_GAME_ID[sample.gameId];

  return trainingFlow.games.find((game) => game.gameType === gameType) ?? null;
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
  const state = getSessionFlowStoreState();
  const flowState = state.trainingFlow;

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
    flowState?.sessionId ?? state.learningSessionSelection?.sessionId ?? 'A';
  const firstSample = samples[0];
  const startedAt = toBackendTimestamp(
    firstSample?.timestampMs ??
      flowState?.startedAt ??
      state.learningSessionSelection?.selectedAt ??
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
  if (getSessionFlowStoreState().attentionUploadPayload != null) {
    updateSessionFlowStore(() => ({ attentionUploadPayload: null }));
  }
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
  const state = getSessionFlowStoreState();
  const flowState = state.trainingFlow;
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
  const state = getSessionFlowStoreState();
  const submittedAreaIds = state.trainingFlow?.attentionSubmittedAreaIds ?? [];
  const fallbackSamples = currentAttentionSamples.filter(
    sample => !submittedAreaIds.includes(sample.areaId),
  );
  const fallbackWindows = createAttentionWindows(fallbackSamples);
  updateSessionFlowStore(() => ({
    attentionUploadPayload: sessionPayload == null
      ? null
      : {
          ...sessionPayload,
          samples: createAttentionSamplePayloads(fallbackSamples),
          windows: fallbackWindows,
        },
  }));
  persistSessionFlowState();

  return getSessionFlowStoreState().attentionUploadPayload;
}

export function getAttentionUploadPayload() {
  return getSessionFlowStoreState().attentionUploadPayload;
}

export function clearAttentionUploadPayload() {
  updateSessionFlowStore(() => ({ attentionUploadPayload: null }));
  persistSessionFlowState();
}

export function enqueueStoredAttentionUploadPayload(areaId: TrainingAreaId | null = null) {
  const payload = getAttentionUploadPayload();

  if (payload == null) {
    return null;
  }

  const id = enqueuePendingAttentionUpload(areaId, payload);
  clearAttentionUploadPayload();

  return id;
}

export function enqueuePendingAttentionUpload(
  areaId: TrainingAreaId | null,
  payload: SessionAttentionUploadPayload,
) {
  const id = createPendingAttentionUploadId(areaId, payload);
  const now = Date.now();
  updateSessionFlowStore((state) => {
    const existingUpload = state.pendingAttentionUploads.find(upload => upload.id === id);
    const nextUpload: PendingAttentionUpload = {
      areaId,
      createdAtMs: existingUpload?.createdAtMs ?? now,
      id,
      lastTriedAtMs: existingUpload?.lastTriedAtMs ?? null,
      payload,
      retryCount: existingUpload?.retryCount ?? 0,
    };

    return {
      pendingAttentionUploads: [
        ...state.pendingAttentionUploads.filter(upload => upload.id !== id),
        nextUpload,
      ],
    };
  });
  persistSessionFlowState();

  return id;
}

export function getPendingAttentionUploads() {
  return getSessionFlowStoreState().pendingAttentionUploads;
}

export function recordPendingAttentionUploadAttempt(id: string) {
  const now = Date.now();
  updateSessionFlowStore((state) => ({
    pendingAttentionUploads: state.pendingAttentionUploads.map(upload =>
      upload.id === id
        ? {
            ...upload,
            lastTriedAtMs: now,
            retryCount: upload.retryCount + 1,
          }
        : upload,
    ),
  }));
  persistSessionFlowState();
}

export function removePendingAttentionUpload(id: string) {
  updateSessionFlowStore((state) => ({
    pendingAttentionUploads: state.pendingAttentionUploads.filter(upload => upload.id !== id),
  }));
  persistSessionFlowState();
}

export function isAttentionAreaSubmitted(areaId: TrainingAreaId) {
  return getSessionFlowStoreState().trainingFlow?.attentionSubmittedAreaIds.includes(areaId) ?? false;
}

export function markAttentionAreaSubmitted(areaId: TrainingAreaId) {
  const trainingFlow = getSessionFlowStoreState().trainingFlow;

  if (!trainingFlow || isAttentionAreaSubmitted(areaId)) {
    return;
  }

  updateSessionFlowStore(() => ({
    trainingFlow: {
      ...trainingFlow,
      attentionSubmittedAreaIds: [
        ...trainingFlow.attentionSubmittedAreaIds,
        areaId,
      ],
    },
  }));
  persistSessionFlowState();
}

export function clearAttentionMonitoring() {
  currentAttentionSamples = [];
  updateSessionFlowStore(() => ({ attentionUploadPayload: null }));
}

export function getTrainingFlowState() {
  return getSessionFlowStoreState().trainingFlow;
}

export function getActiveTrainingAreaId() {
  const trainingFlow = getSessionFlowStoreState().trainingFlow;

  if (!trainingFlow || trainingFlow.completedAt) {
    return null;
  }

  return trainingFlow.areaOrder[trainingFlow.completedAreaIds.length] ?? null;
}

export function isTrainingAreaPlayable(areaId: TrainingAreaId) {
  const trainingFlow = getSessionFlowStoreState().trainingFlow;

  if (!trainingFlow) {
    return true;
  }

  if (trainingFlow.completedAt) {
    return false;
  }

  const activeAreaId = getActiveTrainingAreaId();

  return activeAreaId === areaId;
}

export function getAssignedTrainingGame(areaId: TrainingAreaId) {
  const trainingFlow = getSessionFlowStoreState().trainingFlow;

  if (!trainingFlow) {
    return null;
  }

  return getTrainingArea(areaId).games.find((game) => {
    const gameType = BACKEND_GAME_TYPE_BY_TRAINING_GAME_ID[game.id];

    return trainingFlow.games.some((backendGame) => backendGame.gameType === gameType);
  }) ?? null;
}

export function getAssignedBackendTrainingGame(areaId: TrainingAreaId) {
  const trainingFlow = getSessionFlowStoreState().trainingFlow;

  if (!trainingFlow) {
    return null;
  }

  const assignedGame = getAssignedTrainingGame(areaId);

  if (!assignedGame) {
    return null;
  }

  const gameType = BACKEND_GAME_TYPE_BY_TRAINING_GAME_ID[assignedGame.id];

  return trainingFlow.games.find((game) => game.gameType === gameType) ?? null;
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

function deriveAreaOrderFromSessionGames(backendGames: BackendTrainingGame[]) {
  return TRAINING_FLOW_AREA_ORDER.filter((areaId) => {
    const area = getTrainingArea(areaId);

    return area.games.some((game) => {
      const backendGameType = BACKEND_GAME_TYPE_BY_TRAINING_GAME_ID[game.id];

      return backendGames.some((backendGame) => backendGame.gameType === backendGameType);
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
  const trainingFlow = getSessionFlowStoreState().trainingFlow;

  if (!trainingFlow) {
    return;
  }

  updateSessionFlowStore(() => ({
    trainingFlow: {
      ...trainingFlow,
      pendingGameResultsByArea: {
        ...trainingFlow.pendingGameResultsByArea,
        [areaId]: results,
      },
    },
  }));
  persistSessionFlowState();
}

export async function submitAssignedTrainingGameResults(
  areaId: TrainingAreaId,
  results?: GameProblemResult[],
) {
  const trainingFlow = getSessionFlowStoreState().trainingFlow;

  if (!trainingFlow) {
    return null;
  }

  const backendGame = getAssignedBackendTrainingGame(areaId);

  if (!backendGame) {
    return null;
  }

  if (trainingFlow.sessionGameResultSubmittedIds.includes(backendGame.sessionGameId)) {
    return null;
  }

  const submissionKey = `${trainingFlow.trainingSessionId}:${backendGame.sessionGameId}`;
  const inFlightSubmission = inFlightSessionGameResultSubmissions.get(submissionKey);
  if (inFlightSubmission) {
    return inFlightSubmission;
  }

  const gameResults = normalizeGameResults(
    results ?? trainingFlow.pendingGameResultsByArea[areaId] ?? [],
  );

  const submissionPromise = (async () => {
    const response = await saveGameResults({
      gameId: backendGame.gameId,
      results: gameResults,
      sessionGameId: backendGame.sessionGameId,
      trainingSessionId: trainingFlow.trainingSessionId,
    });
    updateSessionFlowStore((state) => {
      if (
        state.trainingFlow?.trainingSessionId !== trainingFlow.trainingSessionId ||
        state.trainingFlow.sessionGameResultSubmittedIds.includes(backendGame.sessionGameId)
      ) {
        return {};
      }

      return {
        trainingFlow: {
          ...state.trainingFlow,
          pendingGameResultsByArea: {
            ...state.trainingFlow.pendingGameResultsByArea,
            [areaId]: gameResults,
          },
          sessionGameResultSubmittedIds: [
            ...state.trainingFlow.sessionGameResultSubmittedIds,
            backendGame.sessionGameId,
          ],
        },
      };
    });
    persistSessionFlowState();

    return response;
  })().finally(() => {
    inFlightSessionGameResultSubmissions.delete(submissionKey);
  });

  inFlightSessionGameResultSubmissions.set(submissionKey, submissionPromise);

  return submissionPromise;
}

export async function completeBackendTrainingSession({
  totalDurationSeconds: requestedTotalDurationSeconds,
}: { totalDurationSeconds?: number | null } = {}) {
  const trainingFlow = getSessionFlowStoreState().trainingFlow;

  if (!trainingFlow || trainingFlow.backendCompletedAt) {
    return null;
  }

  const elapsedMs =
    (trainingFlow.completedAt ?? Date.now()) - trainingFlow.startedAt;
  const totalDurationSeconds = requestedTotalDurationSeconds === undefined
    ? Math.max(0, Math.round(elapsedMs / 1000))
    : requestedTotalDurationSeconds;
  const response = await completeTrainingSession(
    trainingFlow.trainingSessionId,
    totalDurationSeconds,
  );

  updateSessionFlowStore((state) => {
    if (state.trainingFlow?.trainingSessionId !== trainingFlow.trainingSessionId) {
      return {};
    }

    return {
      trainingFlow: {
        ...state.trainingFlow,
        backendCompletedAt: Date.now(),
      },
    };
  });
  persistSessionFlowState();

  return response;
}

export function completeTrainingArea(areaId: TrainingAreaId): TrainingFlowCompletionTarget {
  const trainingFlow = getSessionFlowStoreState().trainingFlow;

  if (!trainingFlow) {
    return { status: 'all-complete' };
  }

  if (trainingFlow.completedAt) {
    return { status: 'all-complete' };
  }

  const activeAreaId = getActiveTrainingAreaId();

  if (activeAreaId !== areaId) {
    const nextAreaId = activeAreaId ?? trainingFlow.areaOrder[0];

    return nextAreaId
      ? { nextAreaId, status: 'next-area' }
      : { status: 'all-complete' };
  }

  const nextCompletedAreaIds = [...trainingFlow.completedAreaIds, areaId];
  const completedBackendGame = getAssignedBackendTrainingGame(areaId);
  const nextSessionGameResultSubmittedIds =
    completedBackendGame == null
      ? trainingFlow.sessionGameResultSubmittedIds
      : Array.from(new Set([
          ...trainingFlow.sessionGameResultSubmittedIds,
          completedBackendGame.sessionGameId,
        ]));

  if (nextCompletedAreaIds.length >= trainingFlow.areaOrder.length) {
    updateSessionFlowStore(() => ({
      trainingFlow: {
        ...trainingFlow,
        completedAreaIds: nextCompletedAreaIds,
        completedAt: Date.now(),
        sessionGameResultSubmittedIds: nextSessionGameResultSubmittedIds,
      },
    }));
    persistSessionFlowState();
    finalizeAttentionSession();

    return { status: 'all-complete' };
  }

  const nextTrainingFlow = {
    ...trainingFlow,
    completedAreaIds: nextCompletedAreaIds,
    sessionGameResultSubmittedIds: nextSessionGameResultSubmittedIds,
  };
  updateSessionFlowStore(() => ({ trainingFlow: nextTrainingFlow }));
  persistSessionFlowState();

  const nextAreaId = nextTrainingFlow.areaOrder[nextCompletedAreaIds.length];

  return {
    nextAreaId,
    status: 'next-area',
  };
}

export function clearSessionFlow() {
  resetCompletedRewardProgress();
  updateSessionFlowStore(() => ({
    ageSession: null,
    faceRecognitionResult: null,
    learningSessionSelection: null,
    trainingFlow: null,
  }));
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

function createPendingAttentionUploadId(
  areaId: TrainingAreaId | null,
  payload: SessionAttentionUploadPayload,
) {
  return `${payload.trainingSessionId}:${areaId ?? 'session'}:${payload.createdAt}`;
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
      pendingAttentionUploads: normalizePendingAttentionUploads(
        storedState.pendingAttentionUploads,
      ),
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
    const state = getSessionFlowStoreState();

    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }

    file.write(
      JSON.stringify({
        affiliation: state.affiliation,
        ageSession: state.ageSession,
        attentionUploadPayload: state.attentionUploadPayload,
        faceRecognitionResult: state.faceRecognitionResult,
        learningSessionSelection: state.learningSessionSelection,
        pendingAttentionUploads: state.pendingAttentionUploads,
        privacyConsent: state.privacyConsent,
        trainingFlow: state.trainingFlow,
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
    pendingAttentionUploads: [],
    privacyConsent: null,
    trainingFlow: null,
  };
}

function normalizePendingAttentionUploads(value: unknown): PendingAttentionUpload[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item): PendingAttentionUpload[] => {
    if (
      typeof item !== 'object' ||
      item == null ||
      !('id' in item) ||
      typeof item.id !== 'string' ||
      !('payload' in item) ||
      typeof item.payload !== 'object' ||
      item.payload == null
    ) {
      return [];
    }

    const areaId = 'areaId' in item && isTrainingAreaId(item.areaId)
      ? item.areaId
      : null;
    const createdAtMs = 'createdAtMs' in item && typeof item.createdAtMs === 'number'
      ? item.createdAtMs
      : Date.now();
    const lastTriedAtMs = 'lastTriedAtMs' in item && typeof item.lastTriedAtMs === 'number'
      ? item.lastTriedAtMs
      : null;
    const retryCount = 'retryCount' in item && typeof item.retryCount === 'number'
      ? Math.max(0, Math.floor(item.retryCount))
      : 0;

    return [{
      areaId,
      createdAtMs,
      id: item.id,
      lastTriedAtMs,
      payload: item.payload as SessionAttentionUploadPayload,
      retryCount,
    }];
  });
}

function isTrainingAreaId(value: unknown): value is TrainingAreaId {
  return (
    value === 'attention' ||
    value === 'memory' ||
    value === 'language' ||
    value === 'problem-solving'
  );
}

function normalizeAffiliation(affiliation: string | null | undefined) {
  const trimmedAffiliation = affiliation?.trim();

  return trimmedAffiliation ? trimmedAffiliation : null;
}
