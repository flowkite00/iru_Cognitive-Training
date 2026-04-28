import {
  getTrainingArea,
  type TrainingAreaId,
  type TrainingGame,
} from '@/src/entities/training-game';

import type {
  AgeSession,
  FaceRecognitionResult,
  LearningSessionId,
  LearningSessionSelection,
} from '../types';

let currentAgeSession: AgeSession | null = null;
let currentLearningSessionSelection: LearningSessionSelection | null = null;
let currentFaceRecognitionResult: FaceRecognitionResult | null = null;
let currentTrainingFlow: TrainingFlowState | null = null;

export const TRAINING_FLOW_AREA_ORDER: TrainingAreaId[] = [
  'attention',
  'memory',
  'language',
  'problem-solving',
];

const SESSION_GAME_ORDER: Record<LearningSessionId, TrainingGame['order']> = {
  A: 1,
  B: 2,
  C: 3,
};

export type TrainingFlowState = {
  areaOrder: TrainingAreaId[];
  completedAreaIds: TrainingAreaId[];
  completedAt: number | null;
  selectedGameOrder: TrainingGame['order'];
  sessionId: LearningSessionId;
  startedAt: number;
};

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
}

export function getAgeSession() {
  return currentAgeSession;
}

export function clearAgeSession() {
  currentAgeSession = null;
  currentLearningSessionSelection = null;
  currentFaceRecognitionResult = null;
  currentTrainingFlow = null;
}

export function saveLearningSessionSelection(sessionId: LearningSessionId) {
  currentLearningSessionSelection = {
    selectedAt: Date.now(),
    sessionId,
  };
  currentFaceRecognitionResult = null;
  currentTrainingFlow = {
    areaOrder: [...TRAINING_FLOW_AREA_ORDER],
    completedAreaIds: [],
    completedAt: null,
    selectedGameOrder: SESSION_GAME_ORDER[sessionId],
    sessionId,
    startedAt: Date.now(),
  };
}

export function getLearningSessionSelection() {
  return currentLearningSessionSelection;
}

export function clearLearningSessionSelection() {
  currentLearningSessionSelection = null;
  currentTrainingFlow = null;
}

export function saveFaceRecognitionResult(result: FaceRecognitionResult) {
  currentFaceRecognitionResult = result;
}

export function getFaceRecognitionResult() {
  return currentFaceRecognitionResult;
}

export function clearFaceRecognitionResult() {
  currentFaceRecognitionResult = null;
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

  return (
    getTrainingArea(areaId).games.find(
      (game) => game.order === currentTrainingFlow?.selectedGameOrder,
    ) ?? null
  );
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

    return { status: 'all-complete' };
  }

  currentTrainingFlow = {
    ...currentTrainingFlow,
    completedAreaIds: nextCompletedAreaIds,
  };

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
}
