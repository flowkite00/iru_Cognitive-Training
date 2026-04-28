import type { ImageSourcePropType } from 'react-native';

export type PuzzleMatchPhase = 'intro' | 'play';

export type PuzzleMatchOption = {
  choiceId: number;
  image: ImageSourcePropType;
  optionIndex: number;
  optionScale: number;
};

export type PuzzleMatchProblem = {
  boardImage: ImageSourcePropType;
  options: PuzzleMatchOption[];
  questionId: string;
};

export type PuzzleMatchTrialResult = {
  questionId: string;
  responseTimeMs: number;
  selectedOptionId: number;
};
