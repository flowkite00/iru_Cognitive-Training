import { useMemo, useState } from 'react';

import { askAiAssistantStream } from '../api';
import type { AssistantQueryResponse } from '../types';

type UseAiAssistantParams = {
  childId: number;
  childName: string;
};

export function useAiAssistant({ childId }: UseAiAssistantParams) {
  const [answer, setAnswer] = useState<AssistantQueryResponse | null>(null);
  const [error, setError] = useState('');
  const [isFallbackLoading, setIsFallbackLoading] = useState(false);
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

    if (answer.source === 'rule_based') {
      return '추천 기준';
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
    setIsFallbackLoading(false);
    setError('');
    setAnswer(null);

    try {
      const request = {
        childId,
        question: trimmedQuestion,
      };

      const response = await askAiAssistantStream(request, {
        onDelta: (_delta, accumulatedAnswer) => {
          setAnswer({
            answer: accumulatedAnswer,
            contextType: null,
            evidence: [],
            fromDate: null,
            sessions: [],
            source: 'llm',
            toDate: null,
          });
          setIsFallbackLoading(false);
        },
        onFallbackStart: () => {
          setIsFallbackLoading(true);
        },
        onFinal: (finalResponse) => {
          setAnswer(finalResponse);
          setIsFallbackLoading(false);
        },
      });

      setAnswer(response);
    } catch (requestError) {
      setAnswer((currentAnswer) => (currentAnswer?.answer ? currentAnswer : null));
      setError(requestError instanceof Error ? requestError.message : 'AI 답변을 불러오지 못했습니다.');
    } finally {
      setIsFallbackLoading(false);
      setIsLoading(false);
    }
  };

  return {
    answer,
    canSubmit,
    error,
    isFallbackLoading,
    isLoading,
    question,
    setQuestion,
    sourceLabel,
    submitQuestion,
  };
}
