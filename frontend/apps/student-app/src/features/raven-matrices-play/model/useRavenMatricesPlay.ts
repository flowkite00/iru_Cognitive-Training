import { useMemo } from 'react';
import type { ImageSourcePropType } from 'react-native';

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
