import type { ImageSourcePropType } from 'react-native';

import type {
  BackendImageChoiceOption,
  BackendImageChoiceProblem,
} from '@/src/features/session-flow/model/imageChoicePayload';

export type PuzzleMatchPhase = 'intro' | 'play';

export type PuzzleMatchOption = BackendImageChoiceOption & {
  optionIndex: number;
  optionScale: number;
};

export type PuzzleMatchProblem = Omit<BackendImageChoiceProblem, 'options'> & {
  options: PuzzleMatchOption[];
};

export type PuzzleMatchTrialResult = {
  isCorrect: boolean;
  questionId: string;
  responseTimeMs: number;
  selectedOptionId: number;
};
