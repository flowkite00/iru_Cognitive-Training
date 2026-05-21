import type { ImageSourcePropType } from 'react-native';

export type Level = 1 | 2 | 3 | 4 | 5;
export type Phase = 'intro' | 'memorize' | 'recall' | 'transition';
export type CueType = 'target' | 'distractor';

export type RoundCue = {
  id: string;
  slotIndex: number;
  type: CueType;
};

export type RoundState = {
  cues: RoundCue[];
  difficultyLevel: number;
  displayTimeMs: number;
  id: string;
  order: number;
  responseTimeMs: number;
  slotCount: number;
  slotIndices: number[];
  starImage: ImageSourcePropType;
  targetSlotIndices: number[];
};
