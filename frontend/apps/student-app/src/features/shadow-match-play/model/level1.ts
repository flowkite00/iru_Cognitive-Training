export type ShadowMatchLevelId = 'level1' | 'level2' | 'level3' | 'level4';

export type ShadowMatchOption = {
  id: 'A' | 'B' | 'C' | 'D';
  image: number;
  label: string;
};

export type ShadowMatchLevel = {
  id: ShadowMatchLevelId;
  guideText?: string;
  helperImage?: number;
  helperImagePosition?: 'top' | 'side';
  problemImage: number;
  options: ShadowMatchOption[];
};

export const SHADOW_MATCH_LEVEL1: ShadowMatchLevel = {
  id: 'level1',
  guideText: '모양에 맞는 보기를 고르세요.',
  problemImage: require('../../../../assets/images/shadow/level1/problem.png'),
  options: [
    {
      id: 'A',
      image: require('../../../../assets/images/shadow/level1/option_A_waterdrop.png'),
      label: 'A',
    },
    {
      id: 'B',
      image: require('../../../../assets/images/shadow/level1/option_B_heart.png'),
      label: 'B',
    },
    {
      id: 'C',
      image: require('../../../../assets/images/shadow/level1/option_C_spade.png'),
      label: 'C',
    },
    {
      id: 'D',
      image: require('../../../../assets/images/shadow/level1/option_D_shield.png'),
      label: 'D',
    },
  ],
};

export const SHADOW_MATCH_LEVEL2: ShadowMatchLevel = {
  id: 'level2',
  guideText: '회전한 보기를 고르세요.',
  helperImage: require('../../../../assets/images/shadow/level2/angle.png'),
  helperImagePosition: 'side',
  problemImage: require('../../../../assets/images/shadow/level2/problem.png'),
  options: [
    {
      id: 'A',
      image: require('../../../../assets/images/shadow/level2/option_a.png'),
      label: 'A',
    },
    {
      id: 'B',
      image: require('../../../../assets/images/shadow/level2/option_b.png'),
      label: 'B',
    },
    {
      id: 'C',
      image: require('../../../../assets/images/shadow/level2/option_c.png'),
      label: 'C',
    },
    {
      id: 'D',
      image: require('../../../../assets/images/shadow/level2/option_d.png'),
      label: 'D',
    },
  ],
};

export const SHADOW_MATCH_LEVEL4: ShadowMatchLevel = {
  id: 'level4',
  guideText: '조각들을 보고 원래 모양을 고르세요.',
  problemImage: require('../../../../assets/images/shadow/level4/problem.png'),
  options: [
    {
      id: 'A',
      image: require('../../../../assets/images/shadow/level4/option_a.png'),
      label: 'A',
    },
    {
      id: 'B',
      image: require('../../../../assets/images/shadow/level4/option_b.png'),
      label: 'B',
    },
    {
      id: 'C',
      image: require('../../../../assets/images/shadow/level4/option_c.png'),
      label: 'C',
    },
    {
      id: 'D',
      image: require('../../../../assets/images/shadow/level4/option_d.png'),
      label: 'D',
    },
  ],
};

export const SHADOW_MATCH_LEVELS: Record<ShadowMatchLevelId, ShadowMatchLevel | undefined> = {
  level1: SHADOW_MATCH_LEVEL1,
  level2: SHADOW_MATCH_LEVEL2,
  level3: undefined,
  level4: SHADOW_MATCH_LEVEL4,
};

export const SHADOW_MATCH_SEQUENCE: ShadowMatchLevelId[] = ['level1', 'level2', 'level4'];
