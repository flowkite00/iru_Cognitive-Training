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

export function readBackendTextChoiceOptions(
  value: unknown,
  context: string,
): BackendTextChoiceOption[] {
  const options = requireArray(value, context)
    .map((option, index) => readBackendTextChoiceOption(option, `${context}[${index}]`, index))
    .sort((first, second) => first.order - second.order);

  if (options.length === 0) {
    throw new Error(`${context}: expected at least one option.`);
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
