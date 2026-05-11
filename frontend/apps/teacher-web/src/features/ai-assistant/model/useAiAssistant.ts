import { useMemo, useState } from 'react';

import { askAiAssistant } from '../api';
import type { AssistantQueryResponse } from '../types';

type UseAiAssistantParams = {
  childId: number;
  childName: string;
};

export function useAiAssistant({ childId, childName }: UseAiAssistantParams) {
  const [answer, setAnswer] = useState<AssistantQueryResponse | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [question, setQuestion] = useState('');

  const canSubmit = useMemo(
    () => !isLoading && question.trim().length > 0,
    [isLoading, question],
  );

  const sourceLabel = useMemo(() => {
    if (!answer) {
      return 'Ready';
    }

    return answer.source === 'llm' ? 'LLM answer' : 'Data summary';
  }, [answer]);

  const submitQuestion = async () => {
    const trimmedQuestion = question.trim();

    if (!trimmedQuestion) {
      setError('Please enter a question.');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const response = await askAiAssistant({
        childId,
        childName,
        question: trimmedQuestion,
      });

      setAnswer(response);
    } catch (requestError) {
      setAnswer(null);
      setError(requestError instanceof Error ? requestError.message : 'Failed to load AI answer.');
    } finally {
      setIsLoading(false);
    }
  };

  return {
    answer,
    canSubmit,
    error,
    isLoading,
    question,
    setQuestion,
    sourceLabel,
    submitQuestion,
  };
}
