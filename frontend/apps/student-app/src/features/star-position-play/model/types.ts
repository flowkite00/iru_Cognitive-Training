import type { ImageSourcePropType } from 'react-native';

export type Level = 1 | 2 | 3 | 4 | 5;
export type Phase = 'intro' | 'memorize' | 'recall';
export type CueType = 'target' | 'distractor';

export type RoundCue = {
  id: string;
  slotIndex: number;
  type: CueType;
};

export type RoundState = {
  cues: RoundCue[];
  id: string;
  starImage: ImageSourcePropType;
  targetSlotIndices: number[];
};
