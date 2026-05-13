import {
  optionalNumber,
  requireArray,
  requireBoolean,
  requireRecord,
  requireString,
} from './backendPayload';

export type BackendTextChoiceOption = {
  id: string;
  isAnswer: boolean;
  order: number;
  text: string;
};

type ReadBackendTextChoiceOptionsConfig = {
  expectedChoiceCount?: number;
};

export function readBackendTextChoiceOptions(
  value: unknown,
  context: string,
  { expectedChoiceCount }: ReadBackendTextChoiceOptionsConfig = {},
): BackendTextChoiceOption[] {
  const options = requireArray(value, context)
    .map((option, index) => readBackendTextChoiceOption(option, `${context}[${index}]`, index))
    .sort((first, second) => first.order - second.order);

  if (expectedChoiceCount != null && options.length !== expectedChoiceCount) {
    throw new Error(`${context}: expected ${expectedChoiceCount} options.`);
  }

  if (options.length < 2) {
    throw new Error(`${context}: expected at least two options.`);
  }

  const answerCount = options.filter((option) => option.isAnswer).length;
  if (answerCount !== 1) {
    throw new Error(`${context}: expected exactly one answer option.`);
  }

  return options;
}

export function requireAnswerTextChoiceOption(
  options: readonly BackendTextChoiceOption[],
  context: string,
) {
  const answer = options.find((option) => option.isAnswer);

  if (!answer) {
    throw new Error(`${context}: expected answer option.`);
  }

  return answer;
}

function readBackendTextChoiceOption(
  option: unknown,
  context: string,
  optionIndex: number,
): BackendTextChoiceOption {
  const backendOption = requireRecord(option, context);
  const optionOrder = optionalNumber(backendOption, 'optionOrder') ?? optionIndex + 1;
  const optionId = optionalNumber(backendOption, 'optionId');

  return {
    id: optionId ? String(optionId) : `option-${optionOrder}`,
    isAnswer: requireBoolean(backendOption, 'isAnswer', context),
    order: optionOrder,
    text: requireString(backendOption, 'optionText', context),
  };
}
