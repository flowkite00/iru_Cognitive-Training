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
  isPaused: boolean;
  isPreparingAssets: boolean;
  isSessionComplete: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  pauseGame: () => void;
  phase: 'intro' | 'play';
  remainingQuestionCount: number;
  resumeGame: () => void;
  selectedChoiceId: number | null;
  skipGame: () => void;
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
  const [isPaused, setIsPaused] = useState(false);
  const questionStartedAtRef = useRef(0);
  const gameStartedAtRef = useRef<number | null>(null);
  const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const questionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const totalTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const questionRemainingMsRef = useRef(0);
  const totalRemainingMsRef = useRef(0);
  const questionTimerStartedAtRef = useRef<number | null>(null);
  const totalTimerStartedAtRef = useRef<number | null>(null);
  const pauseStartedAtRef = useRef<number | null>(null);
  const backendResultsRef = useRef<GameProblemResult[]>([]);
  const preloadPromiseRef = useRef<Promise<void> | null>(null);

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
    if (phase === 'play' && currentProblem && !isPaused && !isSessionComplete) {
      setActiveAttentionResultOrderNo(areaId, currentProblemIndex + 1);
    } else {
      setActiveAttentionResultOrderNo(areaId, null);
    }

    return () => setActiveAttentionResultOrderNo(areaId, null);
  }, [areaId, currentProblem, currentProblemIndex, isPaused, isSessionComplete, phase]);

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

  const preloadProblemImages = useCallback(() => {
    if (preloadPromiseRef.current) {
      return preloadPromiseRef.current;
    }

    const imageUrls = getPreloadImageUrls(problems);

    if (imageUrls.length === 0) {
      preloadPromiseRef.current = Promise.resolve();
      return preloadPromiseRef.current;
    }

    preloadPromiseRef.current = Promise.race([
      Image.prefetch(imageUrls, 'memory-disk')
        .then(() => undefined)
        .catch((error: unknown) => {
          console.warn('[student-app] failed to preload image choice assets', error);
        }),
      new Promise<void>((resolve) => {
        setTimeout(resolve, IMAGE_CHOICE_PREFETCH_TIMEOUT_MS);
      }),
    ]);

    return preloadPromiseRef.current;
  }, [problems]);

  // 인트로 화면 진입과 동시에 백그라운드 preload 시작
  // → 시작하기 클릭 시 이미 완료되어 있어 즉시 게임 시작
  useEffect(() => {
    void preloadProblemImages();
  }, [preloadProblemImages]);

  const clearQuestionTimeout = useCallback(() => {
    if (questionTimeoutRef.current) {
      clearTimeout(questionTimeoutRef.current);
      questionTimeoutRef.current = null;
    }
    questionTimerStartedAtRef.current = null;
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
    totalTimerStartedAtRef.current = null;
  }, []);

  const pauseQuestionTimeout = useCallback(() => {
    if (questionTimeoutRef.current) {
      clearTimeout(questionTimeoutRef.current);
      questionTimeoutRef.current = null;
    }

    if (questionTimerStartedAtRef.current !== null) {
      questionRemainingMsRef.current = Math.max(
        questionRemainingMsRef.current - (Date.now() - questionTimerStartedAtRef.current),
        0,
      );
      questionTimerStartedAtRef.current = null;
    }
  }, []);

  const pauseTotalTimeout = useCallback(() => {
    if (totalTimeoutRef.current) {
      clearTimeout(totalTimeoutRef.current);
      totalTimeoutRef.current = null;
    }

    if (totalTimerStartedAtRef.current !== null) {
      totalRemainingMsRef.current = Math.max(
        totalRemainingMsRef.current - (Date.now() - totalTimerStartedAtRef.current),
        0,
      );
      totalTimerStartedAtRef.current = null;
    }
  }, []);

  const pauseGame = useCallback(() => {
    if (phase !== 'play' || isInteractionLocked || isSessionComplete || isPaused) {
      return;
    }

    clearAdvanceTimeout();
    pauseQuestionTimeout();
    pauseTotalTimeout();
    pauseStartedAtRef.current = Date.now();
    setIsPaused(true);
  }, [
    clearAdvanceTimeout,
    isInteractionLocked,
    isPaused,
    isSessionComplete,
    pauseQuestionTimeout,
    pauseTotalTimeout,
    phase,
  ]);

  const resumeGame = useCallback(() => {
    if (phase !== 'play' || isSessionComplete) {
      return;
    }

    const pauseStartedAt = pauseStartedAtRef.current;
    if (pauseStartedAt !== null) {
      const pauseDurationMs = Date.now() - pauseStartedAt;
      questionStartedAtRef.current += pauseDurationMs;
      if (gameStartedAtRef.current !== null) {
        gameStartedAtRef.current += pauseDurationMs;
      }
    }
    pauseStartedAtRef.current = null;
    setIsPaused(false);
  }, [isSessionComplete, phase]);

  const advanceAfterCurrentProblem = useCallback(() => {
    if (currentProblemIndex < problems.length - 1) {
      advanceTimeoutRef.current = setTimeout(() => {
        questionStartedAtRef.current = Date.now();
        questionRemainingMsRef.current = problems[currentProblemIndex + 1]?.answerTimeMs ?? 0;
        setSelectedChoiceId(null);
        setIsInteractionLocked(false);
        setCurrentProblemIndex((previous) => previous + 1);
      }, ADVANCE_DELAY_MS);
      return;
    }

    setSelectedChoiceId(null);
    setIsInteractionLocked(false);
  }, [currentProblemIndex, problems]);

  const completeCurrentProblem = useCallback(
    (option: TOption | null) => {
      if (phase !== 'play' || isPaused || isInteractionLocked || !currentProblem) {
        return;
      }

      clearQuestionTimeout();
      questionRemainingMsRef.current = currentProblem.answerTimeMs;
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
      isPaused,
      isInteractionLocked,
      phase,
    ],
  );

  const completeSessionByTotalTimeout = useCallback(() => {
    if (phase !== 'play' || isPaused || isSessionComplete) {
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
    isPaused,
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
    setIsPaused(false);
    const startedAt = Date.now();
    gameStartedAtRef.current = startedAt;
    questionStartedAtRef.current = startedAt;
    questionRemainingMsRef.current = problems[0]?.answerTimeMs ?? 0;
    totalRemainingMsRef.current = totalTimeLimitMs;
    pauseStartedAtRef.current = null;
    setPhase('play');
    setIsPreparingAssets(false);
  }, [
    areaId,
    clearAdvanceTimeout,
    clearQuestionTimeout,
    clearTotalTimeout,
    preloadProblemImages,
    problems,
    totalTimeLimitMs,
  ]);

  const startGame = useCallback(() => {
    if (isPreparingAssets) {
      return;
    }

    void startGameAfterPreload();
  }, [isPreparingAssets, startGameAfterPreload]);

  useEffect(() => {
    clearQuestionTimeout();

    if (
      phase !== 'play' ||
      isPaused ||
      isSessionComplete ||
      isInteractionLocked ||
      !currentProblem
    ) {
      return;
    }

    questionTimeoutRef.current = setTimeout(() => {
      completeCurrentProblem(null);
    }, Math.max(questionRemainingMsRef.current, 0));
    questionTimerStartedAtRef.current = Date.now();

    return pauseQuestionTimeout;
  }, [
    clearQuestionTimeout,
    completeCurrentProblem,
    currentProblem,
    isPaused,
    isInteractionLocked,
    isSessionComplete,
    pauseQuestionTimeout,
    phase,
  ]);

  useEffect(() => {
    clearTotalTimeout();

    if (phase !== 'play' || isPaused || isSessionComplete || totalTimeLimitMs <= 0) {
      return;
    }

    totalTimeoutRef.current = setTimeout(() => {
      completeSessionByTotalTimeout();
    }, Math.max(totalRemainingMsRef.current, 0));
    totalTimerStartedAtRef.current = Date.now();

    return pauseTotalTimeout;
  }, [
    clearTotalTimeout,
    completeSessionByTotalTimeout,
    isPaused,
    isSessionComplete,
    pauseTotalTimeout,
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
    isPaused,
    isPreparingAssets,
    isSessionComplete,
    layoutTimer: {
      question: {
        durationMs: currentProblem?.answerTimeMs ?? null,
        isRunning: phase === 'play' && !isPaused && !isSessionComplete,
        resetKey: currentProblem?.questionId ?? currentProblemIndex,
      },
      total: {
        durationMs: totalTimeLimitMs,
        isRunning: phase === 'play' && !isPaused && !isSessionComplete,
        resetKey: 'image-choice-session',
      },
    },
    pauseGame,
    phase,
    remainingQuestionCount,
    resumeGame,
    selectedChoiceId,
    skipGame: completeSessionByTotalTimeout,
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
