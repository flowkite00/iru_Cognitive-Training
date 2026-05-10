import { useMemo } from 'react';
import type { ImageSourcePropType } from 'react-native';

import ravenIntroBoardImage from '@/assets/images/raven/raven_lv3_q20_board.png';
import ravenIntroOptionImage1 from '@/assets/images/raven/raven_lv3_q20_option_1.png';
import ravenIntroOptionImage2 from '@/assets/images/raven/raven_lv3_q20_option_2.png';
import {
  readBackendImageChoiceProblems,
} from '@/src/features/session-flow/model/imageChoicePayload';
import { getBackendTrainingGameLevels } from '@/src/features/session-flow/model/store';
import { useBackendImageChoiceGame } from '@/src/features/session-flow/model/useBackendImageChoiceGame';
import type { GameLayoutTimerStatePair } from '@/src/features/session-flow/types';

import type {
  RavenMatricesOption,
  RavenMatricesOptionDisplay,
  RavenMatricesPhase,
  RavenMatricesProblem,
} from './types';

const OPTION_DISPLAY: RavenMatricesOptionDisplay = {
  optionScale: 1,
  placedOffsetX: 0,
  placedOffsetY: 0,
  placedScale: 1.36,
};
const INTRO_BOARD_IMAGE = ravenIntroBoardImage as ImageSourcePropType;
const INTRO_OPTION_IMAGES = [
  ravenIntroOptionImage1,
  ravenIntroOptionImage2,
] as readonly ImageSourcePropType[];

export type UseRavenMatricesPlayResult = {
  boardImage: ImageSourcePropType;
  currentProblem: RavenMatricesProblem | null;
  handleOptionSelect: (option: RavenMatricesOption) => void;
  introOptionImages: readonly ImageSourcePropType[];
  isInteractionLocked: boolean;
  isPreparingAssets: boolean;
  isSessionComplete: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  phase: RavenMatricesPhase;
  placedChoiceId: number | null;
  remainingQuestionCount: number;
  startGame: () => void;
};

export function useRavenMatricesPlay(): UseRavenMatricesPlayResult {
  const problems = useMemo(() => readBackendRavenMatrixProblems(), []);
  const game = useBackendImageChoiceGame<RavenMatricesOption, RavenMatricesProblem>({
    areaId: 'problem-solving',
    problems,
  });

  return {
    ...game,
    boardImage: INTRO_BOARD_IMAGE,
    introOptionImages: INTRO_OPTION_IMAGES,
    phase: game.phase,
    placedChoiceId: game.selectedChoiceId,
  };
}

function readBackendRavenMatrixProblems(): RavenMatricesProblem[] {
  return readBackendImageChoiceProblems(
    getBackendTrainingGameLevels('problem-solving'),
    'RAVEN_MATRIX',
  ).map((problem) => ({
    ...problem,
    options: problem.options.map((option) => ({
      ...option,
      optionDisplay: OPTION_DISPLAY,
    })),
  }));
}
