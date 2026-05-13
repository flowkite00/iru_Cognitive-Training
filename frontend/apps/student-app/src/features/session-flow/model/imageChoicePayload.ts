import type { ImageSourcePropType } from 'react-native';

import type { BackendGameLevel, GameProblemResult } from '../types';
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
} from './backendPayload';
import { createResultTiming } from './resultTiming';

export type BackendImageChoiceOption = {
  choiceId: number;
  image: ImageSourcePropType;
  isAnswer: boolean;
  optionIndex: number;
};

export type BackendImageChoiceProblem = {
  answerTimeMs: number;
  boardImage: ImageSourcePropType;
  boardImageUrl: string;
  difficultyLevel: number;
  options: BackendImageChoiceOption[];
  questionId: string;
};

const EXPECTED_CHOICE_COUNT_BY_GAME_TYPE: Record<string, number> = {
  RAVEN_MATRIX: 4,
  RAVEN_PUZZLE: 4,
};

export function readBackendImageChoiceProblems(
  levels: BackendGameLevel[],
  gameType: string,
): BackendImageChoiceProblem[] {
  const payloadLevels = getPayloadLevels(levels, gameType);
  const problems = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
    const context = `${gameType}.levels[${levelIndex}].payload`;
    const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel;
    const answerTimeMs = requirePositiveNumber(payload, 'answerTimeMs', context);
    const questions = requireArray(payload.questions, `${context}.questions`);

    return questions.map((question, index) =>
      readBackendImageChoiceProblem(
        question,
        {
          answerTimeMs,
          difficultyLevel,
          gameType,
        },
        `${context}.questions[${index}]`,
      ),
    );
  });

  if (problems.length === 0) {
    throw new Error(`${gameType}: backend questions are empty.`);
  }

  return problems;
}

export function toImageChoiceProblemResult({
  option,
  problem,
  gameStartedAt,
  responseTimeMs,
  submittedAt,
  trialStartedAt,
  trialIndex,
}: {
  option: BackendImageChoiceOption;
  problem: BackendImageChoiceProblem;
  gameStartedAt: number | null;
  responseTimeMs: number;
  submittedAt: number;
  trialStartedAt: number | null;
  trialIndex: number;
}): GameProblemResult {
  return {
    answerChangeCount: 0,
    durationMs: responseTimeMs,
    isCorrect: option.isAnswer,
    orderNo: trialIndex + 1,
    presentedPayload: JSON.stringify({
      options: problem.options.map((item) => ({
        choiceId: item.choiceId,
        isAnswer: item.isAnswer,
        optionIndex: item.optionIndex,
      })),
      questionId: problem.questionId,
    }),
    problemId: toNullableProblemId(problem.questionId),
    resultPayload: {
      answerTimeMs: problem.answerTimeMs,
      difficultyLevel: problem.difficultyLevel,
      questionId: problem.questionId,
      responseTimeMs,
      selectedOptionId: option.choiceId,
      trialIndex: trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: String(option.choiceId),
    ...createResultTiming({
      gameStartedAt,
      submittedAt,
      trialStartedAt,
    }),
  };
}

export function toImageChoiceTimeoutResult({
  problem,
  gameStartedAt,
  responseTimeMs = problem.answerTimeMs,
  submittedAt,
  trialStartedAt,
  trialIndex,
}: {
  problem: BackendImageChoiceProblem;
  gameStartedAt: number | null;
  responseTimeMs?: number;
  submittedAt: number;
  trialStartedAt: number | null;
  trialIndex: number;
}): GameProblemResult {
  return {
    answerChangeCount: 0,
    durationMs: responseTimeMs,
    isCorrect: false,
    orderNo: trialIndex + 1,
    presentedPayload: JSON.stringify({
      options: problem.options.map((item) => ({
        choiceId: item.choiceId,
        isAnswer: item.isAnswer,
        optionIndex: item.optionIndex,
      })),
      questionId: problem.questionId,
    }),
    problemId: toNullableProblemId(problem.questionId),
    resultPayload: {
      answerTimeMs: problem.answerTimeMs,
      difficultyLevel: problem.difficultyLevel,
      questionId: problem.questionId,
      responseTimeMs,
      selectedOptionId: null,
      timeout: true,
      trialIndex: trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: 'NONE',
    ...createResultTiming({
      gameStartedAt,
      submittedAt,
      trialStartedAt,
    }),
  };
}

function readBackendImageChoiceProblem(
  question: unknown,
  config: {
    answerTimeMs: number;
    difficultyLevel: number;
    gameType: string;
  },
  context: string,
): BackendImageChoiceProblem {
  const backendQuestion = requireRecord(question, context);
  const options = requireArray(backendQuestion.options, `${context}.options`)
    .map((option, index) => readBackendImageChoiceOption(option, `${context}.options[${index}]`, index))
    .sort((first, second) => first.optionIndex - second.optionIndex);

  const expectedChoiceCount = EXPECTED_CHOICE_COUNT_BY_GAME_TYPE[config.gameType];
  if (expectedChoiceCount != null && options.length !== expectedChoiceCount) {
    throw new Error(`${context}.options: expected ${expectedChoiceCount} options.`);
  }

  if (options.length < 2) {
    throw new Error(`${context}.options: expected at least two options.`);
  }

  const answerCount = options.filter((option) => option.isAnswer).length;
  if (answerCount !== 1) {
    throw new Error(`${context}.options: expected exactly one answer option.`);
  }
  const boardImageUrl = readBoardImageUrl(backendQuestion, context);

  return {
    answerTimeMs: config.answerTimeMs,
    boardImage: toImageSource(boardImageUrl, `${context}.boardImageUrl`),
    boardImageUrl,
    difficultyLevel: config.difficultyLevel,
    options,
    questionId: String(requireNumber(backendQuestion, 'questionId', context)),
  };
}

function readBoardImageUrl(backendQuestion: Record<string, unknown>, context: string) {
  const imageUrl =
    optionalString(backendQuestion, 'boardImageUrl') ??
    optionalString(backendQuestion, 'questionImageUrl') ??
    optionalString(backendQuestion, 'problemImageUrl') ??
    optionalString(backendQuestion, 'imageUrl');

  if (!imageUrl) {
    return requireString(backendQuestion, 'boardImageUrl', context);
  }

  return imageUrl;
}

function readBackendImageChoiceOption(
  option: unknown,
  context: string,
  optionIndex: number,
): BackendImageChoiceOption {
  const backendOption = requireRecord(option, context);
  const optionOrder = optionalNumber(backendOption, 'optionOrder');

  return {
    choiceId: requireNumber(backendOption, 'optionId', context),
    image: toImageSource(
      requireString(backendOption, 'imageUrl', context),
      `${context}.imageUrl`,
    ),
    isAnswer: requireBoolean(backendOption, 'isAnswer', context),
    optionIndex: toDisplayOptionIndex(optionOrder, optionIndex),
  };
}

function toDisplayOptionIndex(
  optionOrder: number | undefined,
  fallbackIndex: number,
) {
  if (typeof optionOrder !== 'number') {
    return fallbackIndex + 1;
  }

  return optionOrder + 1;
}
