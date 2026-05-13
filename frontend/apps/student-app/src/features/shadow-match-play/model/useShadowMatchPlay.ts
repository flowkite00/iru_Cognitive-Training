import { Image as ExpoImage } from 'expo-image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';

import shadowLevel1OptionA from '@/assets/images/shadow/level1/option_A_waterdrop.png';
import shadowLevel1OptionB from '@/assets/images/shadow/level1/option_B_heart.png';
import shadowLevel1OptionC from '@/assets/images/shadow/level1/option_C_spade.png';
import shadowLevel1OptionD from '@/assets/images/shadow/level1/option_D_shield.png';
import shadowLevel1Problem from '@/assets/images/shadow/level1/problem.png';
import shadowLevel2OptionA from '@/assets/images/shadow/level2/option_a.png';
import shadowLevel2OptionB from '@/assets/images/shadow/level2/option_b.png';
import shadowLevel2OptionC from '@/assets/images/shadow/level2/option_c.png';
import shadowLevel2OptionD from '@/assets/images/shadow/level2/option_d.png';
import shadowLevel2Problem from '@/assets/images/shadow/level2/problem.png';
import shadowLevel3OptionA from '@/assets/images/shadow/level3/option_a.png';
import shadowLevel3OptionB from '@/assets/images/shadow/level3/option_b.png';
import shadowLevel3OptionC from '@/assets/images/shadow/level3/option_c.png';
import shadowLevel3OptionD from '@/assets/images/shadow/level3/option_d.png';
import shadowLevel3Problem from '@/assets/images/shadow/level3/problem.png';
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
  setActiveAttentionResultOrderNo,
} from '@/src/features/session-flow/model/store';
import { useTotalTimeLimit } from '@/src/features/session-flow/model/useTotalTimeLimit';
import type {
  GameLayoutTimerStatePair,
  GameProblemResult,
} from '@/src/features/session-flow/types';

import {
  toShadowMatchDifficultyLevel,
  type ShadowMatchDifficultyLevel,
} from './difficulty';
import type { ShadowMatchLevel, ShadowMatchOption, ShadowMatchPhase } from './types';

const MIN_SHADOW_ANSWER_TIME_MS = 8000;
const SHADOW_ASSET_PREFETCH_TIMEOUT_MS = 5000;
const LOCAL_SHADOW_INTRO_LEVELS: ShadowMatchLevel[] = [
  createLocalShadowIntroLevel({
    answerIndex: 1,
    difficultyLevel: 1,
    id: 'intro-shadow-level-1',
    options: [shadowLevel1OptionA, shadowLevel1OptionB, shadowLevel1OptionC, shadowLevel1OptionD],
    problemImage: shadowLevel1Problem,
    questionId: 'intro-1',
  }),
  createLocalShadowIntroLevel({
    answerIndex: 1,
    difficultyLevel: 2,
    id: 'intro-shadow-level-2',
    options: [shadowLevel2OptionA, shadowLevel2OptionB, shadowLevel2OptionC, shadowLevel2OptionD],
    problemImage: shadowLevel2Problem,
    questionId: 'intro-2',
  }),
  createLocalShadowIntroLevel({
    answerIndex: 3,
    difficultyLevel: 3,
    id: 'intro-shadow-level-3',
    options: [shadowLevel3OptionA, shadowLevel3OptionB, shadowLevel3OptionC, shadowLevel3OptionD],
    problemImage: shadowLevel3Problem,
    questionId: 'intro-4',
  }),
];
const LOCAL_SHADOW_SAME_SHAPE_INTRO_LEVEL = createLocalShadowIntroLevel({
  answerIndex: 0,
  difficultyLevel: 2,
  id: 'intro-shadow-same-shape',
  options: [shadowLevel2Problem, shadowLevel2OptionB, shadowLevel2OptionC, shadowLevel2OptionD],
  problemImage: shadowLevel2Problem,
  questionId: 'intro-same-shape',
});

export type UseShadowMatchPlayResult = {
  currentLevel: ShadowMatchLevel;
  currentProblemNumber: number;
  debugDifficultyLevel: ShadowMatchDifficultyLevel | null;
  handleOptionPress: (optionId: ShadowMatchOption['id']) => void;
  introDifficultyLevel: ShadowMatchDifficultyLevel;
  introGuideItems: ShadowIntroGuideItem[];
  isPaused: boolean;
  isPreparingAssets: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  pauseGame: () => void;
  phase: ShadowMatchPhase;
  remainingCount: number;
  restart: () => void;
  resumeGame: () => void;
  selectDebugDifficultyLevel: (difficultyLevel: ShadowMatchDifficultyLevel) => void;
  selectedOptionId: ShadowMatchOption['id'] | null;
  startGame: () => void;
  totalProblemCount: number;
};

export type ShadowIntroGuideItem = {
  description: string;
  level: ShadowMatchLevel;
  title: string;
  type: 'assemble' | 'missing' | 'rotate' | 'same';
};

export function useShadowMatchPlay(): UseShadowMatchPlayResult {
  const sequence = useMemo<ShadowMatchLevel[]>(() => readBackendShadowLevels(), []);
  const sessionDifficultyLevel = toShadowMatchDifficultyLevel(sequence[0]?.difficultyLevel) ?? 1;
  const [debugDifficultyLevel, setDebugDifficultyLevel] =
    useState<ShadowMatchDifficultyLevel | null>(null);
  const introDifficultyLevel = debugDifficultyLevel ?? sessionDifficultyLevel;
  const totalProblemCount = sequence.length;
  const totalTimeLimitMs = useMemo(
    () => sequence.reduce((sum, level) => sum + level.answerTimeMs, 0),
    [sequence],
  );
  const introGuideItems = useMemo(
    () => createShadowIntroGuideItems(sequence, introDifficultyLevel),
    [introDifficultyLevel, sequence],
  );
  const [phase, setPhase] = useState<ShadowMatchPhase>('intro');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPreparingAssets, setIsPreparingAssets] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState<ShadowMatchOption['id'] | null>(null);
  const questionStartedAtRef = useRef<number | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const questionRemainingMsRef = useRef(0);
  const questionTimerStartedAtRef = useRef<number | null>(null);
  const questionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pauseStartedAtRef = useRef<number | null>(null);
  const roundSettledRef = useRef(false);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);

  const currentLevel = sequence[currentIndex];
  const remainingCount = phase === 'done' ? 0 : totalProblemCount - currentIndex;

  useEffect(() => {
    setActiveAttentionResultOrderNo(
      'attention',
      phase === 'playing' && !isPaused ? currentIndex + 1 : null,
    );

    return () => setActiveAttentionResultOrderNo('attention', null);
  }, [currentIndex, isPaused, phase]);

  const startGame = async () => {
    if (isPreparingAssets) {
      return;
    }

    setIsPreparingAssets(true);
    await preloadShadowImages(sequence);
    setCurrentIndex(0);
    setSelectedOptionId(null);
    setIsPaused(false);
    roundSettledRef.current = false;
    resultHistoryRef.current = [];
    saveAssignedTrainingGameResults('attention', []);
    const startedAt = Date.now();
    gameStartedAtRef.current = startedAt;
    questionStartedAtRef.current = startedAt;
    questionRemainingMsRef.current = sequence[0]?.answerTimeMs ?? 0;
    pauseStartedAtRef.current = null;
    setPhase('playing');
    setIsPreparingAssets(false);
  };

  const restart = () => {
    setCurrentIndex(0);
    setSelectedOptionId(null);
    roundSettledRef.current = false;
    setIsPaused(false);
    pauseStartedAtRef.current = null;
    questionRemainingMsRef.current = sequence[0]?.answerTimeMs ?? 0;
    resultHistoryRef.current = [];
    setPhase('intro');
  };

  const clearQuestionTimeout = useCallback(() => {
    if (questionTimeoutRef.current) {
      clearTimeout(questionTimeoutRef.current);
      questionTimeoutRef.current = null;
    }
    questionTimerStartedAtRef.current = null;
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

  const completeCurrentProblem = useCallback(
    (selectedOption: ShadowMatchOption | null) => {
      if (phase !== 'playing' || isPaused || roundSettledRef.current) {
        return;
      }

      roundSettledRef.current = true;
      clearQuestionTimeout();
      questionRemainingMsRef.current = currentLevel.answerTimeMs;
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
      questionRemainingMsRef.current = sequence[currentIndex + 1]?.answerTimeMs ?? 0;
      roundSettledRef.current = false;
      setSelectedOptionId(null);
    },
    [clearQuestionTimeout, currentIndex, currentLevel, isPaused, phase, sequence, totalProblemCount],
  );

  const handleOptionPress = (optionId: ShadowMatchOption['id']) => {
    if (phase !== 'playing' || isPaused || roundSettledRef.current) {
      return;
    }

    const selectedOption = currentLevel.options.find((option) => option.id === optionId);

    if (!selectedOption) {
      return;
    }

    completeCurrentProblem(selectedOption);
  };

  const finishSessionDueToTime = useCallback(() => {
    if (phase !== 'playing' || isPaused) {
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
  }, [currentIndex, currentLevel, isPaused, phase]);

  const pauseGame = useCallback(() => {
    if (phase !== 'playing' || isPaused || roundSettledRef.current) {
      return;
    }

    pauseQuestionTimeout();
    pauseStartedAtRef.current = Date.now();
    setIsPaused(true);
  }, [isPaused, pauseQuestionTimeout, phase]);

  const resumeGame = useCallback(() => {
    if (phase !== 'playing') {
      return;
    }

    const pauseStartedAt = pauseStartedAtRef.current;
    if (pauseStartedAt !== null) {
      const pauseDurationMs = Date.now() - pauseStartedAt;
      if (questionStartedAtRef.current !== null) {
        questionStartedAtRef.current += pauseDurationMs;
      }
      if (gameStartedAtRef.current !== null) {
        gameStartedAtRef.current += pauseDurationMs;
      }
    }
    pauseStartedAtRef.current = null;
    setIsPaused(false);
  }, [phase]);

  useTotalTimeLimit({
    durationMs: totalTimeLimitMs,
    isRunning: !isPaused && phase !== 'intro' && phase !== 'done',
    onExpire: finishSessionDueToTime,
    preserveRemainingOnStop: true,
    resetKey: 'shadow-match-session',
  });

  useEffect(() => {
    if (phase !== 'playing' || isPaused || roundSettledRef.current) {
      return;
    }

    questionTimeoutRef.current = setTimeout(() => {
      completeCurrentProblem(null);
    }, Math.max(questionRemainingMsRef.current, 0));
    questionTimerStartedAtRef.current = Date.now();

    return pauseQuestionTimeout;
  }, [
    completeCurrentProblem,
    currentLevel.answerTimeMs,
    currentLevel.id,
    isPaused,
    pauseQuestionTimeout,
    phase,
  ]);

  return {
    currentLevel,
    currentProblemNumber: currentIndex + 1,
    debugDifficultyLevel,
    handleOptionPress,
    introDifficultyLevel,
    introGuideItems,
    isPaused,
    isPreparingAssets,
    layoutTimer: {
      question: {
        durationMs: currentLevel.answerTimeMs,
        isRunning: phase === 'playing' && !isPaused && selectedOptionId === null,
        resetKey: currentLevel.id,
      },
      total: {
        durationMs: totalTimeLimitMs,
        isRunning: !isPaused && phase !== 'intro' && phase !== 'done',
        resetKey: 'shadow-match-session',
      },
    },
    pauseGame,
    phase,
    remainingCount,
    restart,
    resumeGame,
    selectDebugDifficultyLevel: setDebugDifficultyLevel,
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
  difficultyLevel: ShadowMatchDifficultyLevel,
): ShadowIntroGuideItem[] {
  const stableSequence = LOCAL_SHADOW_INTRO_LEVELS.length > 0
    ? LOCAL_SHADOW_INTRO_LEVELS
    : [...sequence].sort(compareShadowLevelsForIntroGuide);
  const findByType = (type: ShadowIntroGuideItem['type']) =>
    stableSequence.find((level) => getShadowGuideType(level) === type);
  const findByDifficulty = (difficultyLevel: ShadowMatchDifficultyLevel) =>
    stableSequence.find(
      (level) => toShadowMatchDifficultyLevel(level.difficultyLevel) === difficultyLevel,
    );
  const fallbackLevel = stableSequence[0] ?? sequence[0];

  const guideItems: ShadowIntroGuideItem[] = [
    {
      description: '접은 그림을 펼쳤을 때 빈칸에 맞는 조각을 골라요.',
      level: findByType('missing') ?? fallbackLevel,
      title: '빠진 부분 채우기',
      type: 'missing',
    },
    {
      description: '흩어진 조각이 어떤 그림이 될지 떠올려요.',
      level: findByDifficulty(3) ?? findByType('assemble') ?? fallbackLevel,
      title: '조각 모아 보기',
      type: 'assemble',
    },
    {
      description: '보기에서 같은 모양을 골라요.',
      level: LOCAL_SHADOW_SAME_SHAPE_INTRO_LEVEL,
      title: '같은 모양 찾기',
      type: 'same',
    },
  ];

  if (difficultyLevel === 1) {
    return guideItems.filter((item) => item.type === 'missing');
  }

  if (difficultyLevel === 2) {
    return [
      {
        description: '보기와 같은 모양의 그림을 골라요.',
        level: findByDifficulty(2) ?? findByType('assemble') ?? fallbackLevel,
        title: '같은 모양 찾기',
        type: 'same',
      },
    ];
  }

  return guideItems.filter((item) => item.type === 'assemble');
}

function createLocalShadowIntroLevel({
  answerIndex,
  difficultyLevel,
  helperImage,
  helperImagePosition,
  id,
  options,
  problemImage,
  questionId,
}: {
  answerIndex: number;
  difficultyLevel: number;
  helperImage?: ImageSourcePropType;
  helperImagePosition?: ShadowMatchLevel['helperImagePosition'];
  id: string;
  options: readonly ImageSourcePropType[];
  problemImage: ImageSourcePropType;
  questionId: string;
}): ShadowMatchLevel {
  const answerId = `intro-option-${answerIndex + 1}`;

  return {
    answerId,
    answerTimeMs: MIN_SHADOW_ANSWER_TIME_MS,
    difficultyLevel,
    helperImage,
    helperImagePosition,
    id,
    options: options.map((image, index) => ({
      id: `intro-option-${index + 1}`,
      image,
      isAnswer: index === answerIndex,
      label: String(index + 1),
      optionOrder: index,
    })),
    problemImage,
    questionId,
  };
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
