import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';

import {
  MOCK_PUZZLE_MATCH_PROBLEMS,
  PUZZLE_MATCH_BOARD_IMAGE,
  PUZZLE_MATCH_INTRO_OPTION_IMAGES,
} from './mockProblems';
import type {
  PuzzleMatchOption,
  PuzzleMatchPhase,
  PuzzleMatchProblem,
  PuzzleMatchTrialResult,
} from './types';

const ADVANCE_DELAY_MS = 450;

export type UsePuzzleMatchPlayResult = {
  boardImage: ImageSourcePropType;
  currentProblem: PuzzleMatchProblem | null;
  handleOptionSelect: (option: PuzzleMatchOption) => void;
  introOptionImages: readonly ImageSourcePropType[];
  isInteractionLocked: boolean;
  isSessionComplete: boolean;
  phase: PuzzleMatchPhase;
  remainingQuestionCount: number;
  selectedChoiceId: number | null;
  startGame: () => void;
};

export function usePuzzleMatchPlay(): UsePuzzleMatchPlayResult {
  const [phase, setPhase] = useState<PuzzleMatchPhase>('intro');
  const [currentProblemIndex, setCurrentProblemIndex] = useState(0);
  const [selectedChoiceId, setSelectedChoiceId] = useState<number | null>(null);
  const [trialResults, setTrialResults] = useState<PuzzleMatchTrialResult[]>([]);
  const [isInteractionLocked, setIsInteractionLocked] = useState(false);

  const currentProblem = MOCK_PUZZLE_MATCH_PROBLEMS[currentProblemIndex] ?? null;
  const isSessionComplete = trialResults.length >= MOCK_PUZZLE_MATCH_PROBLEMS.length;
  const remainingQuestionCount = isSessionComplete
    ? 0
    : MOCK_PUZZLE_MATCH_PROBLEMS.length - currentProblemIndex;
  const questionStartedAtRef = useRef(0);
  const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (advanceTimeoutRef.current) {
        clearTimeout(advanceTimeoutRef.current);
      }
    };
  }, []);

  const handleOptionSelect = useCallback(
    (option: PuzzleMatchOption) => {
      if (phase !== 'play' || isInteractionLocked || !currentProblem) {
        return;
      }

      setIsInteractionLocked(true);
      setSelectedChoiceId(option.choiceId);
      const isLastProblem = currentProblemIndex >= MOCK_PUZZLE_MATCH_PROBLEMS.length - 1;

      setTrialResults((previous) => [
        ...previous,
        {
          questionId: currentProblem.questionId,
          responseTimeMs: Date.now() - questionStartedAtRef.current,
          selectedOptionId: option.choiceId,
        },
      ]);

      if (!isLastProblem) {
        advanceTimeoutRef.current = setTimeout(() => {
          questionStartedAtRef.current = Date.now();
          setSelectedChoiceId(null);
          setIsInteractionLocked(false);
          setCurrentProblemIndex((previous) => previous + 1);
        }, ADVANCE_DELAY_MS);
      }
    },
    [currentProblem, currentProblemIndex, isInteractionLocked, phase],
  );

  const startGame = useCallback(() => {
    if (advanceTimeoutRef.current) {
      clearTimeout(advanceTimeoutRef.current);
      advanceTimeoutRef.current = null;
    }

    setCurrentProblemIndex(0);
    setSelectedChoiceId(null);
    setTrialResults([]);
    setIsInteractionLocked(false);
    questionStartedAtRef.current = Date.now();
    setPhase('play');
  }, []);

  const sessionResult = useMemo(
    () => ({
      session_id: 'mock-session-pattern-finding',
      trialResults,
    }),
    [trialResults],
  );

  useEffect(() => {
    if (trialResults.length === MOCK_PUZZLE_MATCH_PROBLEMS.length) {
      console.warn('pattern finding mock session result', sessionResult);
    }
  }, [sessionResult, trialResults.length]);

  return {
    boardImage: PUZZLE_MATCH_BOARD_IMAGE,
    currentProblem,
    handleOptionSelect,
    introOptionImages: PUZZLE_MATCH_INTRO_OPTION_IMAGES,
    isInteractionLocked,
    isSessionComplete,
    phase,
    remainingQuestionCount,
    selectedChoiceId,
    startGame,
  };
}
