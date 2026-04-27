export type AgeSession = {
  age: number;
  verifiedAt: number;
};

export type LearningSessionId = 'A' | 'B' | 'C';

export type LearningSessionSelection = {
  selectedAt: number;
  sessionId: LearningSessionId;
};

export type FaceRecognitionStatus = 'scanning' | 'recognized';

export type FaceRecognitionResult = {
  confidence?: number;
  recognizedAt: number;
  source: 'development-mock' | 'mediapipe';
};

export type FaceRecognitionDetector = {
  start: (callbacks: {
    onFaceRecognized: (result?: Omit<FaceRecognitionResult, 'recognizedAt'>) => void;
  }) => () => void;
};

export type AgeAuthResult =
  | {
      ok: true;
      session: AgeSession;
    }
  | {
      ok: false;
      reason: 'invalid-age';
    };
