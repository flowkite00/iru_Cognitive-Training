import { Image } from 'expo-image';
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
import {
  saveAssignedTrainingGameResults,
  setActiveAttentionResultOrderNo,
} from './store';
import type { GameLayoutTimerStatePair, GameProblemResult } from '../types';

const ADVANCE_DELAY_MS = 450;
const IMAGE_CHOICE_PREFETCH_TIMEOUT_MS = 5000;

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
  isPreparingAssets: boolean;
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
  const [isPreparingAssets, setIsPreparingAssets] = useState(false);
  const questionStartedAtRef = useRef(0);
  const gameStartedAtRef = useRef<number | null>(null);
  const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const questionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const totalTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backendResultsRef = useRef<GameProblemResult[]>([]);
  const preloadedRef = useRef(false);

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
    if (phase === 'play' && currentProblem && !isSessionComplete) {
      setActiveAttentionResultOrderNo(areaId, currentProblemIndex + 1);
    } else {
      setActiveAttentionResultOrderNo(areaId, null);
    }

    return () => setActiveAttentionResultOrderNo(areaId, null);
  }, [areaId, currentProblem, currentProblemIndex, isSessionComplete, phase]);

  useEffect(() => {
    return () => {
      if (advanceTimeoutRef.current) {
        clearTimeout(advanceTimeoutRef.current);
      }

      if (questionTimeoutRef.current) {
        clearTimeout(questionTimeoutRef.current);
      }

      if (totalTimeoutRef.current) {
        clearTimeout(totalTimeoutRef.current);
      }
    };
  }, []);

  const preloadProblemImages = useCallback(async () => {
    if (preloadedRef.current) {
      return;
    }

    const imageUrls = getPreloadImageUrls(problems);

    if (imageUrls.length === 0) {
      preloadedRef.current = true;
      return;
    }

    await Promise.race([
      Image.prefetch(imageUrls, 'memory-disk')
        .then(() => undefined)
        .catch((error: unknown) => {
          console.warn('[student-app] failed to preload image choice assets', error);
        }),
      new Promise<void>((resolve) => {
        setTimeout(resolve, IMAGE_CHOICE_PREFETCH_TIMEOUT_MS);
      }),
    ]);

    preloadedRef.current = true;
  }, [problems]);

  const clearQuestionTimeout = useCallback(() => {
    if (questionTimeoutRef.current) {
      clearTimeout(questionTimeoutRef.current);
      questionTimeoutRef.current = null;
    }
  }, []);

  const clearAdvanceTimeout = useCallback(() => {
    if (advanceTimeoutRef.current) {
      clearTimeout(advanceTimeoutRef.current);
      advanceTimeoutRef.current = null;
    }
  }, []);

  const clearTotalTimeout = useCallback(() => {
    if (totalTimeoutRef.current) {
      clearTimeout(totalTimeoutRef.current);
      totalTimeoutRef.current = null;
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
      const submittedAt = Date.now();
      const trialStartedAt = questionStartedAtRef.current;
      const responseTimeMs = submittedAt - trialStartedAt;

      setIsInteractionLocked(true);
      setSelectedChoiceId(option?.choiceId ?? null);
      setCompletedCount((previous) => previous + 1);
      backendResultsRef.current = [
        ...backendResultsRef.current,
        option
          ? toImageChoiceProblemResult({
              gameStartedAt: gameStartedAtRef.current,
              option,
              problem: currentProblem,
              responseTimeMs,
              submittedAt,
              trialStartedAt,
              trialIndex: currentProblemIndex,
            })
          : toImageChoiceTimeoutResult({
              gameStartedAt: gameStartedAtRef.current,
              problem: currentProblem,
              responseTimeMs,
              submittedAt,
              trialStartedAt,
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

  const completeSessionByTotalTimeout = useCallback(() => {
    if (phase !== 'play' || isSessionComplete) {
      return;
    }

    clearQuestionTimeout();
    clearAdvanceTimeout();
    clearTotalTimeout();

    const submittedAt = Date.now();
    const nextResults = [...backendResultsRef.current];
    for (let index = nextResults.length; index < problems.length; index++) {
      const problem = problems[index];

      if (problem) {
        const trialStartedAt = index === currentProblemIndex ? questionStartedAtRef.current : submittedAt;
        nextResults.push(
          toImageChoiceTimeoutResult({
            gameStartedAt: gameStartedAtRef.current,
            problem,
            responseTimeMs: Math.max(0, submittedAt - trialStartedAt),
            submittedAt,
            trialStartedAt,
            trialIndex: index,
          }),
        );
      }
    }

    backendResultsRef.current = nextResults;
    saveAssignedTrainingGameResults(areaId, nextResults);
    setSelectedChoiceId(null);
    setIsInteractionLocked(false);
    setCurrentProblemIndex(Math.max(0, problems.length - 1));
    setCompletedCount(problems.length);
  }, [
    areaId,
    clearAdvanceTimeout,
    clearQuestionTimeout,
    clearTotalTimeout,
    currentProblemIndex,
    isSessionComplete,
    phase,
    problems,
  ]);

  const handleOptionSelect = useCallback(
    (option: TOption) => {
      completeCurrentProblem(option);
    },
    [completeCurrentProblem],
  );

  const startGameAfterPreload = useCallback(async () => {
    clearAdvanceTimeout();
    clearQuestionTimeout();
    clearTotalTimeout();
    setIsPreparingAssets(true);
    await preloadProblemImages();

    setCurrentProblemIndex(0);
    setSelectedChoiceId(null);
    setCompletedCount(0);
    backendResultsRef.current = [];
    saveAssignedTrainingGameResults(areaId, []);
    setIsInteractionLocked(false);
    const startedAt = Date.now();
    gameStartedAtRef.current = startedAt;
    questionStartedAtRef.current = startedAt;
    setPhase('play');
    setIsPreparingAssets(false);
  }, [
    areaId,
    clearAdvanceTimeout,
    clearQuestionTimeout,
    clearTotalTimeout,
    preloadProblemImages,
  ]);

  const startGame = useCallback(() => {
    if (isPreparingAssets) {
      return;
    }

    void startGameAfterPreload();
  }, [isPreparingAssets, startGameAfterPreload]);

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
    clearTotalTimeout();

    if (phase !== 'play' || isSessionComplete || totalTimeLimitMs <= 0) {
      return;
    }

    totalTimeoutRef.current = setTimeout(() => {
      completeSessionByTotalTimeout();
    }, totalTimeLimitMs);

    return clearTotalTimeout;
  }, [
    clearTotalTimeout,
    completeSessionByTotalTimeout,
    isSessionComplete,
    phase,
    totalTimeLimitMs,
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
    isPreparingAssets,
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

function getPreloadImageUrls<TOption extends BackendImageChoiceOption>(
  problems: readonly ImageChoiceProblem<TOption>[],
) {
  const imageUrls = new Set<string>();

  problems.forEach((problem) => {
    addImageSourceUri(imageUrls, problem.boardImage);
    problem.options.forEach((option) => addImageSourceUri(imageUrls, option.image));
  });

  return [...imageUrls];
}

function addImageSourceUri(imageUrls: Set<string>, source: ImageSourcePropType) {
  if (typeof source === 'number') {
    return;
  }

  if (Array.isArray(source)) {
    source.forEach((item) => addImageSourceUri(imageUrls, item));
    return;
  }

  if (typeof source.uri === 'string' && source.uri.length > 0) {
    imageUrls.add(source.uri);
  }
}
