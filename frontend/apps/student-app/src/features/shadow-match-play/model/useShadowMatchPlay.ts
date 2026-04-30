import { Image as ExpoImage } from 'expo-image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';

import {
  getPayloadLevels,
  optionalNumber,
  optionalString,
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

const MIN_SHADOW_ANSWER_TIME_MS = 8000;
const SHADOW_ASSET_PREFETCH_TIMEOUT_MS = 5000;

export type UseShadowMatchPlayResult = {
  currentLevel: ShadowMatchLevel;
  currentProblemNumber: number;
  handleOptionPress: (optionId: ShadowMatchOption['id']) => void;
  introGuideItems: ShadowIntroGuideItem[];
  isPreparingAssets: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  phase: ShadowMatchPhase;
  remainingCount: number;
  restart: () => void;
  selectedOptionId: ShadowMatchOption['id'] | null;
  startGame: () => void;
  totalProblemCount: number;
};

export type ShadowIntroGuideItem = {
  description: string;
  level: ShadowMatchLevel;
  title: string;
  type: 'assemble' | 'missing' | 'rotate';
};

export function useShadowMatchPlay(): UseShadowMatchPlayResult {
  const sequence = useMemo<ShadowMatchLevel[]>(() => readBackendShadowLevels(), []);
  const totalProblemCount = sequence.length;
  const totalTimeLimitMs = useMemo(
    () => sequence.reduce((sum, level) => sum + level.answerTimeMs, 0),
    [sequence],
  );
  const introGuideItems = useMemo(() => createShadowIntroGuideItems(sequence), [sequence]);
  const [phase, setPhase] = useState<ShadowMatchPhase>('intro');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPreparingAssets, setIsPreparingAssets] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState<ShadowMatchOption['id'] | null>(null);
  const questionStartedAtRef = useRef<number | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const roundSettledRef = useRef(false);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);

  const currentLevel = sequence[currentIndex];
  const remainingCount = phase === 'done' ? 0 : totalProblemCount - currentIndex;

  const startGame = async () => {
    if (isPreparingAssets) {
      return;
    }

    setIsPreparingAssets(true);
    await preloadShadowImages(sequence);
    setCurrentIndex(0);
    setSelectedOptionId(null);
    roundSettledRef.current = false;
    resultHistoryRef.current = [];
    saveAssignedTrainingGameResults('attention', []);
    const startedAt = Date.now();
    gameStartedAtRef.current = startedAt;
    questionStartedAtRef.current = startedAt;
    setPhase('playing');
    setIsPreparingAssets(false);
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
    introGuideItems,
    isPreparingAssets,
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
  const angleImageUrl =
    optionalString(backendQuestion, 'angleImageUrl') ??
    optionalString(backendQuestion, 'angleUrl') ??
    optionalString(backendQuestion, 'angleURL');
  const angleImage = angleImageUrl
    ? toImageSource(angleImageUrl, `${context}.angleImageUrl`)
    : undefined;
  const options = requireArray(backendQuestion.options, `${context}.options`)
    .map((option, index) => toShadowOption(option, `${context}.options[${index}]`, index))
    .sort((first, second) => first.optionOrder - second.optionOrder);
  const answer = options.find((option) => option.isAnswer);

  if (!answer) {
    throw new Error(`${context}.options: expected answer option.`);
  }

  return {
    answerId: answer.id,
    answerTimeMs: Math.max(config.answerTimeMs, MIN_SHADOW_ANSWER_TIME_MS),
    difficultyLevel: config.difficultyLevel,
    helperImage: angleImage,
    helperImagePosition: angleImage ? 'side' : undefined,
    guideText: getShadowGuideText(config.difficultyLevel, Boolean(angleImage)),
    id: `backend-shadow-${config.levelIndex}-${questionId}`,
    options,
    problemImage: toImageSource(
      requireString(backendQuestion, 'questionImageUrl', context),
      `${context}.questionImageUrl`,
    ),
    questionId,
  };
}

function createShadowIntroGuideItems(
  sequence: readonly ShadowMatchLevel[],
): ShadowIntroGuideItem[] {
  const stableSequence = [...sequence].sort(compareShadowLevelsForIntroGuide);
  const findByType = (type: ShadowIntroGuideItem['type']) =>
    stableSequence.find((level) => getShadowGuideType(level) === type);
  const fallbackLevel = stableSequence[0] ?? sequence[0];

  return [
    {
      description: '접은 그림을 펼쳤을 때 빈칸에 맞는 조각을 골라요.',
      level: findByType('missing') ?? fallbackLevel,
      title: '빠진 부분 채우기',
      type: 'missing',
    },
    {
      description: '흩어진 조각이 어떤 그림이 될지 떠올려요.',
      level: findByType('assemble') ?? fallbackLevel,
      title: '조각 모아 보기',
      type: 'assemble',
    },
    {
      description: '화살표처럼 돌리면 어떤 모양인지 봐요.',
      level: findByType('rotate') ?? fallbackLevel,
      title: '돌린 모양 찾기',
      type: 'rotate',
    },
  ];
}

function compareShadowLevelsForIntroGuide(first: ShadowMatchLevel, second: ShadowMatchLevel) {
  const firstId = Number(first.questionId);
  const secondId = Number(second.questionId);

  if (Number.isFinite(firstId) && Number.isFinite(secondId)) {
    return firstId - secondId;
  }

  return first.questionId.localeCompare(second.questionId);
}

function getShadowGuideType(level: ShadowMatchLevel): ShadowIntroGuideItem['type'] {
  if (level.helperImage) {
    return 'rotate';
  }

  if (level.difficultyLevel <= 1) {
    return 'missing';
  }

  return 'assemble';
}

function getShadowGuideText(difficultyLevel: number, hasAngleImage: boolean) {
  if (hasAngleImage) {
    return '그림을 화살표 방향으로 돌린 모양을 아래에서 찾아요.';
  }

  if (difficultyLevel <= 1) {
    return '접힌 그림을 펼쳤을 때 빈칸에 들어갈 조각을 골라요.';
  }

  if (difficultyLevel >= 2) {
    return '조각들을 모아 만들 수 있는 그림을 아래에서 골라요.';
  }

  return '접힌 그림을 펼쳤을 때 빈칸에 들어갈 조각을 골라요.';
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

async function preloadShadowImages(levels: readonly ShadowMatchLevel[]) {
  const urls = getShadowImageUrls(levels);

  if (urls.length === 0) {
    return;
  }

  const preloadPromise = ExpoImage.prefetch(urls, 'memory-disk').catch((error: unknown) => {
    console.warn('[student-app] failed to preload shadow assets', error);
  });

  await Promise.race([
    preloadPromise,
    new Promise<void>((resolve) => {
      setTimeout(resolve, SHADOW_ASSET_PREFETCH_TIMEOUT_MS);
    }),
  ]);
}

function getShadowImageUrls(levels: readonly ShadowMatchLevel[]) {
  const urls = new Set<string>();

  levels.forEach((level) => {
    addImageSourceUri(urls, level.problemImage);
    if (level.helperImage) {
      addImageSourceUri(urls, level.helperImage);
    }
    level.options.forEach((option) => addImageSourceUri(urls, option.image));
  });

  return [...urls];
}

function addImageSourceUri(urls: Set<string>, source: ImageSourcePropType) {
  if (typeof source === 'number') {
    return;
  }

  if (Array.isArray(source)) {
    source.forEach((item) => addImageSourceUri(urls, item));
    return;
  }

  if (typeof source.uri === 'string' && source.uri.length > 0) {
    urls.add(source.uri);
  }
}
