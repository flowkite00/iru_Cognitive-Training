import level1OptionAImage from '@/assets/images/shadow/level1/option_A_waterdrop.png';
import level1OptionBImage from '@/assets/images/shadow/level1/option_B_heart.png';
import level1OptionCImage from '@/assets/images/shadow/level1/option_C_spade.png';
import level1OptionDImage from '@/assets/images/shadow/level1/option_D_shield.png';
import level1ProblemImage from '@/assets/images/shadow/level1/problem.png';
import level2HelperImage from '@/assets/images/shadow/level2/angle.png';
import level2OptionAImage from '@/assets/images/shadow/level2/option_a.png';
import level2OptionBImage from '@/assets/images/shadow/level2/option_b.png';
import level2OptionCImage from '@/assets/images/shadow/level2/option_c.png';
import level2OptionDImage from '@/assets/images/shadow/level2/option_d.png';
import level2ProblemImage from '@/assets/images/shadow/level2/problem.png';
import level4OptionAImage from '@/assets/images/shadow/level4/option_a.png';
import level4OptionBImage from '@/assets/images/shadow/level4/option_b.png';
import level4OptionCImage from '@/assets/images/shadow/level4/option_c.png';
import level4OptionDImage from '@/assets/images/shadow/level4/option_d.png';
import level4ProblemImage from '@/assets/images/shadow/level4/problem.png';

import type { ShadowMatchLevel, ShadowMatchLevelId } from './types';

export const SHADOW_MATCH_LEVEL1: ShadowMatchLevel = {
  id: 'level1',
  guideText: '\uBB38\uC81C\uC640 \uAC19\uC740 \uBAA8\uC591\uC758 \uADF8\uB9BC\uC790\uB97C \uACE8\uB77C\uC8FC\uC138\uC694.',
  problemImage: level1ProblemImage,
  options: [
    {
      id: 'A',
      image: level1OptionAImage,
      label: 'A',
    },
    {
      id: 'B',
      image: level1OptionBImage,
      label: 'B',
    },
    {
      id: 'C',
      image: level1OptionCImage,
      label: 'C',
    },
    {
      id: 'D',
      image: level1OptionDImage,
      label: 'D',
    },
  ],
};

export const SHADOW_MATCH_LEVEL2: ShadowMatchLevel = {
  id: 'level2',
  guideText: '\uAC01\uB3C4\uB97C \uBCF4\uACE0 \uAC19\uC740 \uBAA8\uC591\uC758 \uADF8\uB9BC\uC790\uB97C \uACE8\uB77C\uC8FC\uC138\uC694.',
  helperImage: level2HelperImage,
  helperImagePosition: 'side',
  problemImage: level2ProblemImage,
  options: [
    {
      id: 'A',
      image: level2OptionAImage,
      label: 'A',
    },
    {
      id: 'B',
      image: level2OptionBImage,
      label: 'B',
    },
    {
      id: 'C',
      image: level2OptionCImage,
      label: 'C',
    },
    {
      id: 'D',
      image: level2OptionDImage,
      label: 'D',
    },
  ],
};

export const SHADOW_MATCH_LEVEL4: ShadowMatchLevel = {
  id: 'level4',
  guideText: '\uB3CC\uB824\uC11C \uBCF4\uACE0 \uAC19\uC740 \uBAA8\uC591\uC758 \uADF8\uB9BC\uC790\uB97C \uACE8\uB77C\uC8FC\uC138\uC694.',
  problemImage: level4ProblemImage,
  options: [
    {
      id: 'A',
      image: level4OptionAImage,
      label: 'A',
    },
    {
      id: 'B',
      image: level4OptionBImage,
      label: 'B',
    },
    {
      id: 'C',
      image: level4OptionCImage,
      label: 'C',
    },
    {
      id: 'D',
      image: level4OptionDImage,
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

export const SHADOW_MATCH_SEQUENCE: ShadowMatchLevel[] = [
  SHADOW_MATCH_LEVEL1,
  SHADOW_MATCH_LEVEL2,
  SHADOW_MATCH_LEVEL4,
];

