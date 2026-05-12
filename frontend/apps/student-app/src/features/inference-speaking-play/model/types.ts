export type InferenceSpeakingPhase = 'intro' | 'question' | 'stt' | 'done';

export type InferenceOption = {
  id: string;
  text: string;
};

export type InferenceQuestion = {
  id: string;
  level: 1 | 2 | 3;
  passage: string;
  question: string;
  options: InferenceOption[];
  answerId: string;
};

export type InferenceResponse = {
  questionId: string;
  selectedOptionId: string | null;
  secondsRemaining: number;
  sttText: string;
};

