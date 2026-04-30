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
  const fixedIntroProblem = useMemo(() => getFixedIntroProblem(problems), [problems]);
  const game = useBackendImageChoiceGame<PuzzleMatchOption, PuzzleMatchProblem>({
    areaId: 'problem-solving',
    problems,
  });

  return {
    ...game,
    boardImage: fixedIntroProblem.boardImage,
    introOptionImages: fixedIntroProblem.options.slice(0, 2).map((option) => option.image),
  };
}

function getFixedIntroProblem(problems: readonly PuzzleMatchProblem[]): PuzzleMatchProblem {
  return [...problems].sort(comparePuzzleMatchProblemsForIntro)[0] ?? problems[0];
}

function comparePuzzleMatchProblemsForIntro(
  first: PuzzleMatchProblem,
  second: PuzzleMatchProblem,
) {
  const firstId = Number(first.questionId);
  const secondId = Number(second.questionId);

  if (Number.isFinite(firstId) && Number.isFinite(secondId)) {
    return firstId - secondId;
  }

  return first.questionId.localeCompare(second.questionId);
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
