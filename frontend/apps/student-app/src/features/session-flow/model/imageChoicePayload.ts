import type { ImageSourcePropType } from 'react-native';

import type { BackendGameLevel, GameProblemResult } from '../types';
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
} from './backendPayload';

export type BackendImageChoiceOption = {
  choiceId: number;
  image: ImageSourcePropType;
  isAnswer: boolean;
  optionIndex: number;
};

export type BackendImageChoiceProblem = {
  answerTimeMs: number;
  boardImage: ImageSourcePropType;
  difficultyLevel: number;
  options: BackendImageChoiceOption[];
  questionId: string;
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
  responseTimeMs,
  trialIndex,
}: {
  option: BackendImageChoiceOption;
  problem: BackendImageChoiceProblem;
  responseTimeMs: number;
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
  };
}

export function toImageChoiceTimeoutResult({
  problem,
  trialIndex,
}: {
  problem: BackendImageChoiceProblem;
  trialIndex: number;
}): GameProblemResult {
  return {
    answerChangeCount: 0,
    durationMs: problem.answerTimeMs,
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
      responseTimeMs: problem.answerTimeMs,
      selectedOptionId: null,
      timeout: true,
      trialIndex: trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: 'NONE',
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

  if (!options.some((option) => option.isAnswer)) {
    throw new Error(`${context}.options: expected answer option.`);
  }

  return {
    answerTimeMs: config.answerTimeMs,
    boardImage: toImageSource(
      requireString(backendQuestion, 'boardImageUrl', context),
      `${context}.boardImageUrl`,
    ),
    difficultyLevel: config.difficultyLevel,
    options,
    questionId: String(requireNumber(backendQuestion, 'questionId', context)),
  };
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
