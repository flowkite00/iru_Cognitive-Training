import { useCallback, useEffect, useRef, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';

import type { TrainingAreaId } from '@/src/entities/training-game';

import type {
  BackendImageChoiceOption,
  BackendImageChoiceProblem,
} from './imageChoicePayload';
import {
  toImageChoiceProblemResult,
  toImageChoiceTimeoutResult,
} from './imageChoicePayload';
import { saveAssignedTrainingGameResults } from './store';
import type { GameLayoutTimerStatePair, GameProblemResult } from '../types';

const ADVANCE_DELAY_MS = 450;

type ImageChoiceProblem<TOption extends BackendImageChoiceOption> =
  Omit<BackendImageChoiceProblem, 'options'> & {
    options: TOption[];
  };

export type UseBackendImageChoiceGameResult<
  TOption extends BackendImageChoiceOption,
  TProblem extends ImageChoiceProblem<TOption>,
> = {
  boardImage: ImageSourcePropType;
  currentProblem: TProblem | null;
  handleOptionSelect: (option: TOption) => void;
  introOptionImages: readonly ImageSourcePropType[];
  isInteractionLocked: boolean;
  isSessionComplete: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  phase: 'intro' | 'play';
  remainingQuestionCount: number;
  selectedChoiceId: number | null;
  startGame: () => void;
};

export function useBackendImageChoiceGame<
  TOption extends BackendImageChoiceOption,
  TProblem extends ImageChoiceProblem<TOption>,
>({
  areaId,
  problems,
}: {
  areaId: TrainingAreaId;
  problems: readonly TProblem[];
}): UseBackendImageChoiceGameResult<TOption, TProblem> {
  const [phase, setPhase] = useState<'intro' | 'play'>('intro');
  const [currentProblemIndex, setCurrentProblemIndex] = useState(0);
  const [selectedChoiceId, setSelectedChoiceId] = useState<number | null>(null);
  const [completedCount, setCompletedCount] = useState(0);
  const [isInteractionLocked, setIsInteractionLocked] = useState(false);
  const questionStartedAtRef = useRef(0);
  const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const questionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backendResultsRef = useRef<GameProblemResult[]>([]);

  const currentProblem = problems[currentProblemIndex] ?? null;
  const isSessionComplete = completedCount >= problems.length;
  const remainingQuestionCount = isSessionComplete ? 0 : problems.length - currentProblemIndex;
  const totalTimeLimitMs = problems.reduce(
    (sum, problem) => sum + problem.answerTimeMs,
    0,
  );
  const boardImage = problems[0].boardImage;
  const introOptionImages = problems[0].options.slice(0, 2).map((option) => option.image);

  useEffect(() => {
    return () => {
      if (advanceTimeoutRef.current) {
        clearTimeout(advanceTimeoutRef.current);
      }

      if (questionTimeoutRef.current) {
        clearTimeout(questionTimeoutRef.current);
      }
    };
  }, []);

  const clearQuestionTimeout = useCallback(() => {
    if (questionTimeoutRef.current) {
      clearTimeout(questionTimeoutRef.current);
      questionTimeoutRef.current = null;
    }
  }, []);

  const advanceAfterCurrentProblem = useCallback(() => {
    if (currentProblemIndex < problems.length - 1) {
      advanceTimeoutRef.current = setTimeout(() => {
        questionStartedAtRef.current = Date.now();
        setSelectedChoiceId(null);
        setIsInteractionLocked(false);
        setCurrentProblemIndex((previous) => previous + 1);
      }, ADVANCE_DELAY_MS);
      return;
    }

    setSelectedChoiceId(null);
    setIsInteractionLocked(false);
  }, [currentProblemIndex, problems.length]);

  const completeCurrentProblem = useCallback(
    (option: TOption | null) => {
      if (phase !== 'play' || isInteractionLocked || !currentProblem) {
        return;
      }

      clearQuestionTimeout();
      const responseTimeMs = Date.now() - questionStartedAtRef.current;

      setIsInteractionLocked(true);
      setSelectedChoiceId(option?.choiceId ?? null);
      setCompletedCount((previous) => previous + 1);
      backendResultsRef.current = [
        ...backendResultsRef.current,
        option
          ? toImageChoiceProblemResult({
              option,
              problem: currentProblem,
              responseTimeMs,
              trialIndex: currentProblemIndex,
            })
          : toImageChoiceTimeoutResult({
              problem: currentProblem,
              trialIndex: currentProblemIndex,
            }),
      ];

      advanceAfterCurrentProblem();
    },
    [
      advanceAfterCurrentProblem,
      clearQuestionTimeout,
      currentProblem,
      currentProblemIndex,
      isInteractionLocked,
      phase,
    ],
  );

  const handleOptionSelect = useCallback(
    (option: TOption) => {
      completeCurrentProblem(option);
    },
    [completeCurrentProblem],
  );

  const startGame = useCallback(() => {
    if (advanceTimeoutRef.current) {
      clearTimeout(advanceTimeoutRef.current);
      advanceTimeoutRef.current = null;
    }
    clearQuestionTimeout();

    setCurrentProblemIndex(0);
    setSelectedChoiceId(null);
    setCompletedCount(0);
    backendResultsRef.current = [];
    saveAssignedTrainingGameResults(areaId, []);
    setIsInteractionLocked(false);
    questionStartedAtRef.current = Date.now();
    setPhase('play');
  }, [areaId, clearQuestionTimeout]);

  useEffect(() => {
    clearQuestionTimeout();

    if (phase !== 'play' || isSessionComplete || isInteractionLocked || !currentProblem) {
      return;
    }

    questionTimeoutRef.current = setTimeout(() => {
      completeCurrentProblem(null);
    }, currentProblem.answerTimeMs);

    return clearQuestionTimeout;
  }, [
    clearQuestionTimeout,
    completeCurrentProblem,
    currentProblem,
    isInteractionLocked,
    isSessionComplete,
    phase,
  ]);

  useEffect(() => {
    if (isSessionComplete) {
      saveAssignedTrainingGameResults(areaId, backendResultsRef.current);
    }
  }, [areaId, isSessionComplete]);

  return {
    boardImage,
    currentProblem,
    handleOptionSelect,
    introOptionImages,
    isInteractionLocked,
    isSessionComplete,
    layoutTimer: {
      question: {
        durationMs: currentProblem?.answerTimeMs ?? null,
        isRunning: phase === 'play' && !isSessionComplete,
        resetKey: currentProblem?.questionId ?? currentProblemIndex,
      },
      total: {
        durationMs: totalTimeLimitMs,
        isRunning: phase === 'play' && !isSessionComplete,
        resetKey: 'image-choice-session',
      },
    },
    phase,
    remainingQuestionCount,
    selectedChoiceId,
    startGame,
  };
}
