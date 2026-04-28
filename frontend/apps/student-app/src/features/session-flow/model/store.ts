import { File, Paths } from 'expo-file-system';

import {
  getTrainingArea,
  type TrainingAreaId,
  type TrainingGameId,
} from '@/src/entities/training-game';

import { completeTrainingSession, saveGameResults } from '../api';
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

type PersistedSessionFlowState = {
  ageSession: AgeSession | null;
  faceRecognitionResult: FaceRecognitionResult | null;
  learningSessionSelection: LearningSessionSelection | null;
  trainingFlow: TrainingFlowState | null;
};

const STORAGE_FILE_NAME = 'student-session-flow.json';
const persistedState = readPersistedSessionFlowState();

let currentAgeSession: AgeSession | null = persistedState.ageSession;
let currentLearningSessionSelection: LearningSessionSelection | null =
  persistedState.learningSessionSelection;
let currentFaceRecognitionResult: FaceRecognitionResult | null =
  persistedState.faceRecognitionResult;
let currentTrainingFlow: TrainingFlowState | null = persistedState.trainingFlow;

export type TrainingFlowCompletionTarget =
  | {
      nextAreaId: TrainingAreaId;
      status: 'next-area';
    }
  | {
      status: 'all-complete';
    };

export function saveAgeSession(session: AgeSession) {
  currentAgeSession = session;
  currentLearningSessionSelection = null;
  currentFaceRecognitionResult = null;
  currentTrainingFlow = null;
  persistSessionFlowState();
}

export function getAgeSession() {
  return currentAgeSession;
}

export function clearAgeSession() {
  currentAgeSession = null;
  currentLearningSessionSelection = null;
  currentFaceRecognitionResult = null;
  currentTrainingFlow = null;
  persistSessionFlowState();
}

export function getTrainingSessionNo(sessionId: LearningSessionId) {
  return SESSION_NO_BY_ID[sessionId];
}

export function saveLearningSessionSelection(
  sessionId: LearningSessionId,
  backendSession: TrainingSessionStartResponse,
) {
  currentLearningSessionSelection = {
    backendSession,
    selectedAt: Date.now(),
    sessionId,
  };
  currentFaceRecognitionResult = null;
  currentTrainingFlow = {
    areaOrder: [...TRAINING_FLOW_AREA_ORDER],
    backendCompletedAt: null,
    completedAreaIds: [],
    completedAt: null,
    games: backendSession.games,
    pendingGameResultsByArea: {},
    sessionGameResultSubmittedIds: [],
    sessionId,
    sessionNo: backendSession.sessionNo,
    startedAt: Date.now(),
    trainingSessionId: backendSession.trainingSessionId,
  };
  persistSessionFlowState();
}

export function getLearningSessionSelection() {
  return currentLearningSessionSelection;
}

export function clearLearningSessionSelection() {
  currentLearningSessionSelection = null;
  currentTrainingFlow = null;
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
    sessionGameResultSubmittedIds: [
      ...currentTrainingFlow.sessionGameResultSubmittedIds,
      backendGame.sessionGameId,
    ],
  };
  persistSessionFlowState();

  return response;
}

export async function completeBackendTrainingSession() {
  if (!currentTrainingFlow || currentTrainingFlow.backendCompletedAt) {
    return null;
  }

  const elapsedMs =
    (currentTrainingFlow.completedAt ?? Date.now()) - currentTrainingFlow.startedAt;
  const totalDurationSeconds = Math.max(0, Math.round(elapsedMs / 1000));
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
  currentAgeSession = null;
  currentLearningSessionSelection = null;
  currentFaceRecognitionResult = null;
  currentTrainingFlow = null;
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
      presentedPayload: null,
    }));
}

function readPersistedSessionFlowState(): PersistedSessionFlowState {
  try {
    const file = getSessionFlowFile();

    if (!file.exists) {
      return createEmptyPersistedSessionFlowState();
    }

    const storedState = JSON.parse(file.textSync()) as Partial<PersistedSessionFlowState>;

    return {
      ageSession: storedState.ageSession ?? null,
      faceRecognitionResult: storedState.faceRecognitionResult ?? null,
      learningSessionSelection: storedState.learningSessionSelection ?? null,
      trainingFlow: storedState.trainingFlow ?? null,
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
        ageSession: currentAgeSession,
        faceRecognitionResult: currentFaceRecognitionResult,
        learningSessionSelection: currentLearningSessionSelection,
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
    ageSession: null,
    faceRecognitionResult: null,
    learningSessionSelection: null,
    trainingFlow: null,
  };
}
