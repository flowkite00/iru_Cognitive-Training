import type { ImageSourcePropType } from 'react-native';

export type SituationalSpeakingLevel = 1 | 2 | 3 | 4 | 5;

export type SituationalChoiceKind = 'correct' | 'offTopic' | 'hurtful';

export type SituationalSpeakingChoice = {
  id: string;
  kind: SituationalChoiceKind;
  text: string;
};

export type SituationalSpeakingProblem = {
  answerTimeMs: number;
  audioUrl: string;
  choices: SituationalSpeakingChoice[];
  contextImage: ImageSourcePropType;
  contextImageUrl: string;
  contextType: string;
  correctChoiceId: string;
  id: string;
  illustrationPrompt: string;
  level: SituationalSpeakingLevel;
  sceneId: string;
  situation: string;
  speakerA: string;
  speakerALine: string;
};
