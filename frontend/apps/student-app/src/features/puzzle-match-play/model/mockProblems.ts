import puzzleMatchBoardImage from '@/assets/images/puzzle/퍼즐형 3단계 20번 문제.png';
import puzzleMatchOption1Image from '@/assets/images/puzzle/퍼즐형 3단계 20번 선택지1(정답).png';
import puzzleMatchOption2Image from '@/assets/images/puzzle/퍼즐형 3단계 20번 선택지2.png';
import puzzleMatchOption3Image from '@/assets/images/puzzle/퍼즐형 3단계 20번 선택지3.png';
import puzzleMatchOption4Image from '@/assets/images/puzzle/퍼즐형 3단계 20번 선택지4.png';

import type { PuzzleMatchProblem } from './types';

export const PUZZLE_MATCH_BOARD_IMAGE = puzzleMatchBoardImage;
export const PUZZLE_MATCH_OPTION_1_IMAGE = puzzleMatchOption1Image;
export const PUZZLE_MATCH_OPTION_2_IMAGE = puzzleMatchOption2Image;
export const PUZZLE_MATCH_OPTION_3_IMAGE = puzzleMatchOption3Image;
export const PUZZLE_MATCH_OPTION_4_IMAGE = puzzleMatchOption4Image;

export const PUZZLE_MATCH_INTRO_OPTION_IMAGES = [
  PUZZLE_MATCH_OPTION_1_IMAGE,
  PUZZLE_MATCH_OPTION_2_IMAGE,
] as const;

export const MOCK_PUZZLE_MATCH_PROBLEMS: PuzzleMatchProblem[] = Array.from(
  { length: 2 },
  (_, index) => ({
    boardImage: PUZZLE_MATCH_BOARD_IMAGE,
    options: [
      {
        choiceId: index * 10 + 301,
        image: PUZZLE_MATCH_OPTION_1_IMAGE,
        optionIndex: 1,
        optionScale: 0.78,
      },
      {
        choiceId: index * 10 + 302,
        image: PUZZLE_MATCH_OPTION_2_IMAGE,
        optionIndex: 2,
        optionScale: 0.78,
      },
      {
        choiceId: index * 10 + 303,
        image: PUZZLE_MATCH_OPTION_3_IMAGE,
        optionIndex: 3,
        optionScale: 0.78,
      },
      {
        choiceId: index * 10 + 304,
        image: PUZZLE_MATCH_OPTION_4_IMAGE,
        optionIndex: 4,
        optionScale: 0.78,
      },
    ],
    questionId: `mock-pattern-question-${index + 1}`,
  }),
);
