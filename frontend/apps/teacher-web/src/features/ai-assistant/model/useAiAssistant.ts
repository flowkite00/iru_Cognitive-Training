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
      return '대기';
    }

    if (answer.source === 'refusal') {
      return '응답 거부';
    }

    return answer.source === 'llm' ? 'AI 답변' : '데이터 요약';
  }, [answer]);

  const submitQuestion = async () => {
    const trimmedQuestion = question.trim();

    if (!trimmedQuestion) {
      setError('질문을 입력해 주세요.');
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
      setError(requestError instanceof Error ? requestError.message : 'AI 답변을 불러오지 못했습니다.');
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
