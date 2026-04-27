import type {
  AgeSession,
  FaceRecognitionResult,
  LearningSessionId,
  LearningSessionSelection,
} from '../types';

let currentAgeSession: AgeSession | null = null;
let currentLearningSessionSelection: LearningSessionSelection | null = null;
let currentFaceRecognitionResult: FaceRecognitionResult | null = null;

export function saveAgeSession(session: AgeSession) {
  currentAgeSession = session;
}

export function getAgeSession() {
  return currentAgeSession;
}

export function clearAgeSession() {
  currentAgeSession = null;
}

export function saveLearningSessionSelection(sessionId: LearningSessionId) {
  currentLearningSessionSelection = {
    selectedAt: Date.now(),
    sessionId,
  };
}

export function getLearningSessionSelection() {
  return currentLearningSessionSelection;
}

export function clearLearningSessionSelection() {
  currentLearningSessionSelection = null;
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
