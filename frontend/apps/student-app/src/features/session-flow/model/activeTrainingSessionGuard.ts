import { getActiveTrainingSession } from '../api';
import {
  clearLearningSessionSelection,
  hasPlayableBackendSessionGames,
  refreshLearningSessionSelectionFromBackend,
  saveLearningSessionSelection,
} from './store';
import type { TrainingSessionStartResponse } from '../types';

type ActiveTrainingSessionGuardResult =
  | {
      activeSession: null;
      status: 'missing';
    }
  | {
      activeSession: TrainingSessionStartResponse;
      status: 'matched' | 'replaced';
    };

const VALIDATION_CACHE_TTL_MS = 5000;
let latestSuccessfulValidation:
  | {
      childId: number;
      checkedAt: number;
      result: ActiveTrainingSessionGuardResult;
      trainingAssignmentId: number | null;
      trainingSessionId: number;
    }
  | null = null;

export async function reconcileActiveTrainingSession({
  childId,
  expectedTrainingAssignmentId,
  expectedTrainingSessionId,
}: {
  childId: number;
  expectedTrainingAssignmentId?: number | null;
  expectedTrainingSessionId: number;
}): Promise<ActiveTrainingSessionGuardResult> {
  if (
    latestSuccessfulValidation &&
    latestSuccessfulValidation.childId === childId &&
    latestSuccessfulValidation.trainingAssignmentId === (expectedTrainingAssignmentId ?? null) &&
    latestSuccessfulValidation.trainingSessionId === expectedTrainingSessionId &&
    Date.now() - latestSuccessfulValidation.checkedAt < VALIDATION_CACHE_TTL_MS
  ) {
    return latestSuccessfulValidation.result;
  }

  const activeSession = await getActiveTrainingSession(childId);

  if (!activeSession) {
    latestSuccessfulValidation = null;
    clearLearningSessionSelection();
    return {
      activeSession: null,
      status: 'missing',
    };
  }

  if (!hasPlayableBackendSessionGames(activeSession)) {
    latestSuccessfulValidation = null;
    clearLearningSessionSelection();
    return {
      activeSession: null,
      status: 'missing',
    };
  }

  if (
    expectedTrainingAssignmentId != null &&
    activeSession.trainingAssignmentId !== expectedTrainingAssignmentId
  ) {
    latestSuccessfulValidation = null;
    clearLearningSessionSelection();
    return {
      activeSession: null,
      status: 'missing',
    };
  }

  if (activeSession.trainingSessionId !== expectedTrainingSessionId) {
    latestSuccessfulValidation = null;
    saveLearningSessionSelection('A', activeSession);
    return {
      activeSession,
      status: 'replaced',
    };
  }

  refreshLearningSessionSelectionFromBackend('A', activeSession);

  const result: ActiveTrainingSessionGuardResult = {
    activeSession,
    status: 'matched',
  };
  latestSuccessfulValidation = {
    childId,
    checkedAt: Date.now(),
    result,
    trainingAssignmentId: expectedTrainingAssignmentId ?? null,
    trainingSessionId: expectedTrainingSessionId,
  };

  return result;
}
