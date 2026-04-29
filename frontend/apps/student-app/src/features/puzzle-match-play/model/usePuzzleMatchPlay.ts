import { useMemo } from 'react';
import type { ImageSourcePropType } from 'react-native';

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

  return useBackendImageChoiceGame<PuzzleMatchOption, PuzzleMatchProblem>({
    areaId: 'problem-solving',
    problems,
  });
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
