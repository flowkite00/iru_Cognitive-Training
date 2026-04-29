import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  getPayloadLevels,
  optionalNumber,
  requireArray,
  requireBoolean,
  requireNumber,
  requirePositiveNumber,
  requireRecord,
  requireString,
  toImageSource,
  toNullableProblemId,
} from '@/src/features/session-flow/model/backendPayload';
import { createResultTiming } from '@/src/features/session-flow/model/resultTiming';
import {
  getBackendTrainingGameLevels,
  saveAssignedTrainingGameResults,
} from '@/src/features/session-flow/model/store';
import { useTotalTimeLimit } from '@/src/features/session-flow/model/useTotalTimeLimit';
import type {
  GameLayoutTimerStatePair,
  GameProblemResult,
} from '@/src/features/session-flow/types';

import type { ShadowMatchLevel, ShadowMatchOption, ShadowMatchPhase } from './types';

export type UseShadowMatchPlayResult = {
  currentLevel: ShadowMatchLevel;
  currentProblemNumber: number;
  handleOptionPress: (optionId: ShadowMatchOption['id']) => void;
  layoutTimer: GameLayoutTimerStatePair;
  phase: ShadowMatchPhase;
  remainingCount: number;
  restart: () => void;
  selectedOptionId: ShadowMatchOption['id'] | null;
  startGame: () => void;
  totalProblemCount: number;
};

export function useShadowMatchPlay(): UseShadowMatchPlayResult {
  const sequence = useMemo<ShadowMatchLevel[]>(() => readBackendShadowLevels(), []);
  const totalProblemCount = sequence.length;
  const totalTimeLimitMs = useMemo(
    () => sequence.reduce((sum, level) => sum + level.answerTimeMs, 0),
    [sequence],
  );
  const [phase, setPhase] = useState<ShadowMatchPhase>('intro');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<ShadowMatchOption['id'] | null>(null);
  const questionStartedAtRef = useRef<number | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const roundSettledRef = useRef(false);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);

  const currentLevel = sequence[currentIndex];
  const remainingCount = phase === 'done' ? 0 : totalProblemCount - currentIndex;

  const startGame = () => {
    setCurrentIndex(0);
    setSelectedOptionId(null);
    roundSettledRef.current = false;
    resultHistoryRef.current = [];
    saveAssignedTrainingGameResults('attention', []);
    const startedAt = Date.now();
    gameStartedAtRef.current = startedAt;
    questionStartedAtRef.current = startedAt;
    setPhase('playing');
  };

  const restart = () => {
    setCurrentIndex(0);
    setSelectedOptionId(null);
    roundSettledRef.current = false;
    resultHistoryRef.current = [];
    setPhase('intro');
  };

  const completeCurrentProblem = useCallback(
    (selectedOption: ShadowMatchOption | null) => {
      if (phase !== 'playing' || roundSettledRef.current) {
        return;
      }

      roundSettledRef.current = true;
      setSelectedOptionId(selectedOption?.id ?? null);
      resultHistoryRef.current = [
        ...resultHistoryRef.current,
        toShadowProblemResult({
          gameStartedAt: gameStartedAtRef.current,
          level: currentLevel,
          option: selectedOption,
          questionStartedAt: questionStartedAtRef.current,
          trialIndex: currentIndex,
        }),
      ];

      if (currentIndex >= totalProblemCount - 1) {
        saveAssignedTrainingGameResults('attention', resultHistoryRef.current);
        setPhase('done');
        setSelectedOptionId(null);
        return;
      }

      setCurrentIndex((current) => current + 1);
      questionStartedAtRef.current = Date.now();
      roundSettledRef.current = false;
      setSelectedOptionId(null);
    },
    [currentIndex, currentLevel, phase, totalProblemCount],
  );

  const handleOptionPress = (optionId: ShadowMatchOption['id']) => {
    if (phase !== 'playing' || roundSettledRef.current) {
      return;
    }

    const selectedOption = currentLevel.options.find((option) => option.id === optionId);

    if (!selectedOption) {
      return;
    }

    completeCurrentProblem(selectedOption);
  };

  const finishSessionDueToTime = useCallback(() => {
    if (phase !== 'playing') {
      return;
    }

    if (!roundSettledRef.current) {
      roundSettledRef.current = true;
      resultHistoryRef.current = [
        ...resultHistoryRef.current,
        toShadowProblemResult({
          gameStartedAt: gameStartedAtRef.current,
          level: currentLevel,
          option: null,
          questionStartedAt: questionStartedAtRef.current,
          trialIndex: currentIndex,
        }),
      ];
    }

    saveAssignedTrainingGameResults('attention', resultHistoryRef.current);
    setSelectedOptionId(null);
    setPhase('done');
  }, [currentIndex, currentLevel, phase]);

  useTotalTimeLimit({
    durationMs: totalTimeLimitMs,
    isRunning: phase !== 'intro' && phase !== 'done',
    onExpire: finishSessionDueToTime,
    resetKey: 'shadow-match-session',
  });

  useEffect(() => {
    if (phase !== 'playing' || roundSettledRef.current) {
      return;
    }

    const timeout = setTimeout(() => {
      completeCurrentProblem(null);
    }, currentLevel.answerTimeMs);

    return () => clearTimeout(timeout);
  }, [completeCurrentProblem, currentLevel.answerTimeMs, currentLevel.id, phase]);

  return {
    currentLevel,
    currentProblemNumber: currentIndex + 1,
    handleOptionPress,
    layoutTimer: {
      question: {
        durationMs: currentLevel.answerTimeMs,
        isRunning: phase === 'playing' && selectedOptionId === null,
        resetKey: currentLevel.id,
      },
      total: {
        durationMs: totalTimeLimitMs,
        isRunning: phase !== 'intro' && phase !== 'done',
        resetKey: 'shadow-match-session',
      },
    },
    phase,
    remainingCount,
    restart,
    selectedOptionId,
    startGame,
    totalProblemCount,
  };
}

function readBackendShadowLevels(): ShadowMatchLevel[] {
  const payloadLevels = getPayloadLevels(getBackendTrainingGameLevels('attention'), 'SHADOW');
  const levels = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
    const context = `SHADOW.levels[${levelIndex}].payload`;
    const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel;
    const answerTimeMs = requirePositiveNumber(payload, 'answerTimeMs', context);
    const questions = requireArray(payload.questions, `${context}.questions`);

    return questions.map((question, index) =>
      toShadowLevel(
        question,
        {
          answerTimeMs,
          difficultyLevel,
          levelIndex,
        },
        `${context}.questions[${index}]`,
      ),
    );
  });

  if (levels.length === 0) {
    throw new Error('SHADOW: backend questions are empty.');
  }

  return levels;
}

function toShadowLevel(
  question: unknown,
  config: {
    answerTimeMs: number;
    difficultyLevel: number;
    levelIndex: number;
  },
  context: string,
): ShadowMatchLevel {
  const backendQuestion = requireRecord(question, context);
  const questionId = String(requireNumber(backendQuestion, 'questionId', context));
  const options = requireArray(backendQuestion.options, `${context}.options`)
    .map((option, index) => toShadowOption(option, `${context}.options[${index}]`, index))
    .sort((first, second) => first.optionOrder - second.optionOrder);
  const answer = options.find((option) => option.isAnswer);

  if (!answer) {
    throw new Error(`${context}.options: expected answer option.`);
  }

  return {
    answerId: answer.id,
    answerTimeMs: config.answerTimeMs,
    difficultyLevel: config.difficultyLevel,
    guideText: '같은 그림자를 찾아보세요',
    id: `backend-shadow-${config.levelIndex}-${questionId}`,
    options,
    problemImage: toImageSource(
      requireString(backendQuestion, 'questionImageUrl', context),
      `${context}.questionImageUrl`,
    ),
    questionId,
  };
}

function toShadowOption(
  option: unknown,
  context: string,
  optionIndex: number,
): ShadowMatchOption {
  const backendOption = requireRecord(option, context);
  const optionOrder = optionalNumber(backendOption, 'optionOrder') ?? optionIndex;
  const optionId = requireNumber(backendOption, 'optionId', context);

  return {
    id: String(optionId),
    image: toImageSource(
      requireString(backendOption, 'optionImageUrl', context),
      `${context}.optionImageUrl`,
    ),
    isAnswer: requireBoolean(backendOption, 'isAnswer', context),
    label: String(optionOrder + 1),
    optionOrder,
  };
}

function toShadowProblemResult({
  gameStartedAt,
  level,
  option,
  questionStartedAt,
  trialIndex,
}: {
  gameStartedAt: number | null;
  level: ShadowMatchLevel;
  option: ShadowMatchOption | null;
  questionStartedAt: number | null;
  trialIndex: number;
}): GameProblemResult {
  const submittedAt = Date.now();

  return {
    answerChangeCount: 0,
    durationMs: option ? submittedAt - (questionStartedAt ?? submittedAt) : level.answerTimeMs,
    isCorrect: option?.id === level.answerId,
    orderNo: trialIndex + 1,
    presentedPayload: JSON.stringify({
      options: level.options.map((item) => ({
        id: item.id,
        isAnswer: item.isAnswer,
        optionOrder: item.optionOrder,
      })),
      questionId: level.questionId,
    }),
    problemId: toNullableProblemId(level.questionId),
    resultPayload: {
      answerId: level.answerId,
      answerTimeMs: level.answerTimeMs,
      difficultyLevel: level.difficultyLevel,
      questionId: level.questionId,
      selectedOptionId: option?.id ?? null,
      timeout: option === null,
      trialIndex: trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: option?.id ?? 'NONE',
    ...createResultTiming({
      gameStartedAt,
      submittedAt,
      trialStartedAt: questionStartedAt,
    }),
  };
}
