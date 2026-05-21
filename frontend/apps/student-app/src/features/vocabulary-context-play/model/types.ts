import type { ImageSourcePropType } from 'react-native';

export type VocabularyContextPhase = 'intro' | 'question' | 'stt' | 'done';

export type VocabularyOption = {
  id: string;
  text: string;
};

export type VocabularyQuestion = {
  id: string;
  audioUrl: string;
  contextImage?: ImageSourcePropType;
  contextImageUrl: string;
  level: 1 | 2 | 3;
  passage: string;
  targetWord: string;
  question: string;
  options: VocabularyOption[];
  answerId: string;
};

export type VocabularyResponse = {
  questionId: string;
  selectedOptionId: string | null;
  answerTimeRemaining: number;
  sttText: string;
};

