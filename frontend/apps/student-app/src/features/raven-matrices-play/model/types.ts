import type { ImageSourcePropType } from 'react-native';

import type {
  BackendImageChoiceOption,
  BackendImageChoiceProblem,
} from '@/src/features/session-flow/model/imageChoicePayload';

export type RavenMatricesPhase = 'intro' | 'play';

export type RavenMatricesOptionDisplay = {
  optionScale: number;
  placedOffsetX: number;
  placedOffsetY: number;
  placedScale: number;
};

export type RavenMatricesOption = BackendImageChoiceOption & {
  optionDisplay: RavenMatricesOptionDisplay;
};

export type RavenMatricesProblem = Omit<BackendImageChoiceProblem, 'options'> & {
  options: RavenMatricesOption[];
};

export type RavenMatricesTrialResult = {
  isCorrect: boolean;
  questionId: string;
  responseTimeMs: number;
  selectedOptionId: number;
};
