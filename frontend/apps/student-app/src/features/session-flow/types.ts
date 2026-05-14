export type AgeSession = {
  affiliation: string | null;
  age: number;
  childId: number;
  dueAt?: string | null;
  executionMode?: string | null;
  serialCode?: string | null;
  serialType?: string | null;
  trainingAssignmentId?: number | null;
  verifiedAt: number;
};

export type AgeValidationSession = {
  age: number;
  verifiedAt: number;
};

export type LearningSessionId = 'A' | 'B' | 'C';

export type TrainingSessionNo = 1 | 2 | 3;

export type BackendGameType =
  | 'GO_NOGO'
  | 'TAP_ON_SOUND'
  | 'SHADOW'
  | 'N_BACK'
  | 'STAR_POSITION_MEMORY'
  | 'DIGIT_SPAN'
  | 'SOCIAL_SKILL'
  | 'VOCABULARY_COMPREHENSION'
  | 'REASONING_SPEECH'
  | 'HANOI'
  | 'RAVEN_MATRIX'
  | 'RAVEN_PUZZLE';

export type BackendGameLevel = {
  difficultyLevel: number;
  payload: unknown;
  problemCount: number;
};

export type BackendTrainingGame = {
  domainId: number;
  gameId: number;
  gameOrder: number;
  gameType: BackendGameType;
  levels: BackendGameLevel[];
  sessionGameId: number;
};

export type ChildCreationResponse = {
  age: number;
  childId: number;
  status: string;
};

export type ChildRewardResponse = {
  cycleCompleted: boolean;
  childId: number;
  lastRewardedTrainingSessionId: number | null;
  maxStampCount: number;
  stampCount: number;
  status: string;
};

export type TrainingSessionRewardResponse = {
  alreadyRewarded: boolean;
  childId: number;
  cycleCompleted: boolean;
  earnedThisSession: boolean;
  maxStampCount: number;
  stampCountAfter: number;
  stampCountBefore: number;
  trainingSessionId: number;
};

export type AssignedTrainingGame = {
  assignmentItemId?: number | null;
  difficultyLevel: number;
  gameId: number;
  gameOrder?: number | null;
  gameType: BackendGameType;
};

export type ValidateSerialResponse = {
  childId: number;
  dueAt: string | null;
  executionMode: string;
  games: AssignedTrainingGame[];
  serialType: string;
  status: string;
  trainingAssignmentId: number;
};

export type TrainingSessionStartResponse = {
  childId: number;
  completedSessionGameIds?: number[];
  games: BackendTrainingGame[];
  nextSessionGameId?: number | null;
  sessionNo: TrainingSessionNo;
  status: string;
  trainingAssignmentId?: number | null;
  trainingSessionId: number;
};

export type GameProblemResult = {
  answerChangeCount?: number | null;
  durationMs?: number | null;
  isCorrect: boolean;
  orderNo: number;
  presentedPayload?: string | null;
  problemId?: number | null;
  resultPayload?: object | null;
  resultType?: string | null;
  selectedAnswer?: string | null;
  startedAt?: string | null;
  submittedAt?: string | null;
};

export type GameLayoutTimerState = {
  durationMs: number | null;
  isRunning: boolean;
  resetKey?: number | string | null;
};

export type GameLayoutTimerStatePair = {
  question: GameLayoutTimerState;
  total: GameLayoutTimerState;
};

export type GameResultsSaveResponse = {
  gameId: number;
  receivedCount: number;
  sessionGameId: number;
  status: string;
  trainingSessionId: number;
};

export type TrainingSessionCompleteResponse = {
  status: string;
  totalDurationSeconds: number | null;
  trainingSessionId: number;
};

export type LearningSessionSelection = {
  backendSession: TrainingSessionStartResponse;
  selectedAt: number;
  sessionId: LearningSessionId;
};

export type FaceRecognitionStatus = 'scanning' | 'recognized';

export type FaceRecognitionResult = {
  confidence?: number;
  recognizedAt: number;
  source: 'manual' | 'mediapipe';
};

export type FaceRecognitionDetector = {
  start: (callbacks: {
    onFaceRecognized: (result?: Omit<FaceRecognitionResult, 'recognizedAt'>) => void;
  }) => () => void;
};

export type AgeAuthResult =
  | {
      ok: true;
      session: AgeValidationSession;
    }
  | {
      ok: false;
      reason: 'invalid-age';
    };
