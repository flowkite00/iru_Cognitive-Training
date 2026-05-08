import { useMemo } from 'react';
import type { ImageSourcePropType } from 'react-native';

import puzzleIntroBoardImage from '@/assets/images/puzzle/퍼즐형 3단계 20번 문제.png';
import puzzleIntroOptionAnswerImage from '@/assets/images/puzzle/퍼즐형 3단계 20번 선택지1(정답).png';
import puzzleIntroOptionImage from '@/assets/images/puzzle/퍼즐형 3단계 20번 선택지2.png';
import { readBackendImageChoiceProblems } from '@/src/features/session-flow/model/imageChoicePayload';
import { getBackendTrainingGameLevels } from '@/src/features/session-flow/model/store';
import { useBackendImageChoiceGame } from '@/src/features/session-flow/model/useBackendImageChoiceGame';
import type { GameLayoutTimerStatePair } from '@/src/features/session-flow/types';

import type {
  PuzzleMatchOption,
  PuzzleMatchPhase,
  PuzzleMatchProblem,
} from './types';

const OPTION_SCALE = 1;
const INTRO_BOARD_IMAGE = puzzleIntroBoardImage as ImageSourcePropType;
const INTRO_OPTION_IMAGES = [
  puzzleIntroOptionAnswerImage,
  puzzleIntroOptionImage,
] as readonly ImageSourcePropType[];

export type UsePuzzleMatchPlayResult = {
  boardImage: ImageSourcePropType;
  currentProblem: PuzzleMatchProblem | null;
  handleOptionSelect: (option: PuzzleMatchOption) => void;
  introOptionImages: readonly ImageSourcePropType[];
  isInteractionLocked: boolean;
  isPreparingAssets: boolean;
  isSessionComplete: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  phase: PuzzleMatchPhase;
  remainingQuestionCount: number;
  selectedChoiceId: number | null;
  startGame: () => void;
};

export function usePuzzleMatchPlay(): UsePuzzleMatchPlayResult {
  const problems = useMemo(() => readBackendRavenPuzzleProblems(), []);
  const game = useBackendImageChoiceGame<PuzzleMatchOption, PuzzleMatchProblem>({
    areaId: 'problem-solving',
    problems,
  });

  return {
    ...game,
    boardImage: INTRO_BOARD_IMAGE,
    introOptionImages: INTRO_OPTION_IMAGES,
  };
}

function readBackendRavenPuzzleProblems(): PuzzleMatchProblem[] {
  return readBackendImageChoiceProblems(
    getBackendTrainingGameLevels('problem-solving'),
    'RAVEN_PUZZLE',
  ).map((problem) => ({
    ...problem,
    options: problem.options.map((option) => ({
      ...option,
      optionScale: OPTION_SCALE,
    })),
  }));
}
