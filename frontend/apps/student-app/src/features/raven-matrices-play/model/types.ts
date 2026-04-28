import type { ImageSourcePropType } from 'react-native';

export type RavenMatricesPhase = 'intro' | 'play';

export type RavenMatricesOptionDisplay = {
  optionScale: number;
  placedOffsetX: number;
  placedOffsetY: number;
  placedScale: number;
};

export type RavenMatricesOption = {
  choiceId: number;
  image: ImageSourcePropType;
  isAnswer: boolean;
  optionDisplay: RavenMatricesOptionDisplay;
  optionIndex: number;
};

export type RavenMatricesProblem = {
  boardImage: ImageSourcePropType;
  options: RavenMatricesOption[];
  questionId: string;
};

export type RavenMatricesTrialResult = {
  isCorrect: boolean;
  questionId: string;
  responseTimeMs: number;
  selectedOptionId: number;
};
