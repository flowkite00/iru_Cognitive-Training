import ravenBoardImage from '@/assets/images/raven/raven_lv3_q20_board.png';
import ravenOption1Image from '@/assets/images/raven/raven_lv3_q20_option_1.png';
import ravenOption2Image from '@/assets/images/raven/raven_lv3_q20_option_2.png';
import ravenOption3Image from '@/assets/images/raven/raven_lv3_q20_option_3.png';
import ravenOption4Image from '@/assets/images/raven/raven_lv3_q20_option_4.png';

import type { RavenMatricesProblem } from './types';

export const RAVEN_BOARD_IMAGE = ravenBoardImage;
export const RAVEN_OPTION_1_IMAGE = ravenOption1Image;
export const RAVEN_OPTION_2_IMAGE = ravenOption2Image;
export const RAVEN_OPTION_3_IMAGE = ravenOption3Image;
export const RAVEN_OPTION_4_IMAGE = ravenOption4Image;

export const RAVEN_INTRO_OPTION_IMAGES = [
  RAVEN_OPTION_1_IMAGE,
  RAVEN_OPTION_2_IMAGE,
] as const;

export const MOCK_RAVEN_MATRICES_PROBLEMS: RavenMatricesProblem[] = Array.from(
  { length: 2 },
  (_, index) => ({
    boardImage: RAVEN_BOARD_IMAGE,
    options: [
      {
        choiceId: index * 10 + 101,
        image: RAVEN_OPTION_1_IMAGE,
        isAnswer: true,
        optionDisplay: {
          optionScale: 0.78,
          placedOffsetX: 0,
          placedOffsetY: 0,
          placedScale: 1.36,
        },
        optionIndex: 1,
      },
      {
        choiceId: index * 10 + 102,
        image: RAVEN_OPTION_2_IMAGE,
        isAnswer: false,
        optionDisplay: {
          optionScale: 0.78,
          placedOffsetX: -2,
          placedOffsetY: -2,
          placedScale: 1.34,
        },
        optionIndex: 2,
      },
      {
        choiceId: index * 10 + 103,
        image: RAVEN_OPTION_3_IMAGE,
        isAnswer: false,
        optionDisplay: {
          optionScale: 0.78,
          placedOffsetX: -4,
          placedOffsetY: 2,
          placedScale: 1.42,
        },
        optionIndex: 3,
      },
      {
        choiceId: index * 10 + 104,
        image: RAVEN_OPTION_4_IMAGE,
        isAnswer: false,
        optionDisplay: {
          optionScale: 0.78,
          placedOffsetX: -1,
          placedOffsetY: 0,
          placedScale: 1.38,
        },
        optionIndex: 4,
      },
    ],
    questionId: `mock-raven-question-${index + 1}`,
  }),
);
