import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';

import {
  MOCK_RAVEN_MATRICES_PROBLEMS,
  RAVEN_BOARD_IMAGE,
  RAVEN_INTRO_OPTION_IMAGES,
} from './mockProblems';
import type {
  RavenMatricesOption,
  RavenMatricesPhase,
  RavenMatricesProblem,
  RavenMatricesTrialResult,
} from './types';

const ADVANCE_DELAY_MS = 450;

export type UseRavenMatricesPlayResult = {
  boardImage: ImageSourcePropType;
  currentProblem: RavenMatricesProblem | null;
  handleOptionSelect: (option: RavenMatricesOption) => void;
  introOptionImages: readonly ImageSourcePropType[];
  isInteractionLocked: boolean;
  isSessionComplete: boolean;
  phase: RavenMatricesPhase;
  placedChoiceId: number | null;
  remainingQuestionCount: number;
  startGame: () => void;
};

export function useRavenMatricesPlay(): UseRavenMatricesPlayResult {
  const [phase, setPhase] = useState<RavenMatricesPhase>('intro');
  const [currentProblemIndex, setCurrentProblemIndex] = useState(0);
  const [placedChoiceId, setPlacedChoiceId] = useState<number | null>(null);
  const [trialResults, setTrialResults] = useState<RavenMatricesTrialResult[]>([]);
  const [isInteractionLocked, setIsInteractionLocked] = useState(false);

  const currentProblem = MOCK_RAVEN_MATRICES_PROBLEMS[currentProblemIndex] ?? null;
  const isSessionComplete = trialResults.length >= MOCK_RAVEN_MATRICES_PROBLEMS.length;
  const remainingQuestionCount = isSessionComplete
    ? 0
    : MOCK_RAVEN_MATRICES_PROBLEMS.length - currentProblemIndex;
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
    (option: RavenMatricesOption) => {
      if (phase !== 'play' || isInteractionLocked || !currentProblem) {
        return;
      }

      setIsInteractionLocked(true);
      setPlacedChoiceId(option.choiceId);
      const isLastProblem = currentProblemIndex >= MOCK_RAVEN_MATRICES_PROBLEMS.length - 1;

      setTrialResults((previous) => [
        ...previous,
        {
          isCorrect: option.isAnswer,
          questionId: currentProblem.questionId,
          responseTimeMs: Date.now() - questionStartedAtRef.current,
          selectedOptionId: option.choiceId,
        },
      ]);

      if (!isLastProblem) {
        advanceTimeoutRef.current = setTimeout(() => {
          questionStartedAtRef.current = Date.now();
          setPlacedChoiceId(null);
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
    setPlacedChoiceId(null);
    setTrialResults([]);
    setIsInteractionLocked(false);
    questionStartedAtRef.current = Date.now();
    setPhase('play');
  }, []);

  const sessionResult = useMemo(
    () => ({
      session_id: 'mock-session-raven',
      trialResults,
    }),
    [trialResults],
  );

  useEffect(() => {
    if (trialResults.length === MOCK_RAVEN_MATRICES_PROBLEMS.length) {
      console.warn('raven mock session result', sessionResult);
    }
  }, [sessionResult, trialResults.length]);

  return {
    boardImage: RAVEN_BOARD_IMAGE,
    currentProblem,
    handleOptionSelect,
    introOptionImages: RAVEN_INTRO_OPTION_IMAGES,
    isInteractionLocked,
    isSessionComplete,
    phase,
    placedChoiceId,
    remainingQuestionCount,
    startGame,
  };
}
