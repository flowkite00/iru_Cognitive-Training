import type { ImageSourcePropType } from 'react-native';

export type ShadowMatchLevelId = string;

export type ShadowMatchOptionId = string;

export type ShadowMatchOption = {
  id: ShadowMatchOptionId;
  image: ImageSourcePropType;
  isAnswer: boolean;
  label: string;
  optionOrder: number;
};

export type ShadowMatchLevel = {
  answerId: ShadowMatchOptionId;
  answerTimeMs: number;
  difficultyLevel: number;
  id: ShadowMatchLevelId;
  guideText?: string;
  helperImage?: ImageSourcePropType;
  helperImagePosition?: 'top' | 'side';
  problemImage: ImageSourcePropType;
  questionId: string;
  options: ShadowMatchOption[];
};

export type ShadowMatchPhase = 'intro' | 'playing' | 'done';

