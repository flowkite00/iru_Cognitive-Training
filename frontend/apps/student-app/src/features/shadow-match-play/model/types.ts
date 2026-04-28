import type { ImageSourcePropType } from 'react-native';

export type ShadowMatchLevelId = 'level1' | 'level2' | 'level3' | 'level4';

export type ShadowMatchOptionId = 'A' | 'B' | 'C' | 'D';

export type ShadowMatchOption = {
  id: ShadowMatchOptionId;
  image: ImageSourcePropType;
  label: string;
};

export type ShadowMatchLevel = {
  id: ShadowMatchLevelId;
  guideText?: string;
  helperImage?: ImageSourcePropType;
  helperImagePosition?: 'top' | 'side';
  problemImage: ImageSourcePropType;
  options: ShadowMatchOption[];
};

export type ShadowMatchPhase = 'intro' | 'playing' | 'done';

