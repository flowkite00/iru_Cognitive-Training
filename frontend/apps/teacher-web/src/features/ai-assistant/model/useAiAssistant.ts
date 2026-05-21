import { useCallback, useMemo, useState } from 'react';

import { askAiAssistantStream, getAssistantMessages } from '../api';
import type { AssistantChatMessage, AssistantEvidence, AssistantQueryResponse } from '../types';

type UseAiAssistantParams = {
  childId: number;
  childName: string;
};

export type AssistantConversationMessage = AssistantChatMessage & {
  evidence?: AssistantEvidence[];
  isStreaming?: boolean;
  source?: string | null;
};

function createNow() {
  return new Date().toISOString();
}

export function useAiAssistant({ childId }: UseAiAssistantParams) {
  const [answer, setAnswer] = useState<AssistantQueryResponse | null>(null);
  const [error, setError] = useState('');
  const [isFallbackLoading, setIsFallbackLoading] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<AssistantConversationMessage[]>([]);
  const [question, setQuestion] = useState('');

  const canSubmit = useMemo(
    () => !isLoading,
    [isLoading],
  );

  const sourceLabel = useMemo(() => {
    if (!answer) {
      return '대기';
    }

    if (answer.source === 'refusal') {
      return '응답 거절';
    }

    if (answer.source === 'rule_based') {
      return '추천 기준';
    }

    return answer.source === 'llm' ? 'AI 응답' : '데이터 요약';
  }, [answer]);

  const loadMessages = useCallback(async () => {
    setIsHistoryLoading(true);
    setError('');

    try {
      const history = await getAssistantMessages(childId);
      setMessages(history.messages);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'AI 상담 내역을 불러오지 못했습니다.');
    } finally {
      setIsHistoryLoading(false);
    }
  }, [childId]);

  const updateLatestAssistantMessage = useCallback((
    content: string,
    options: {
      evidence?: AssistantEvidence[];
      isStreaming?: boolean;
      source?: string | null;
    } = {},
  ) => {
    setMessages((currentMessages) => {
      const nextMessages = [...currentMessages];
      const lastIndex = nextMessages.length - 1;
      const latestMessage = nextMessages[lastIndex];

      if (latestMessage?.role !== 'assistant') {
        return [
          ...nextMessages,
          {
            content,
            createdAt: createNow(),
            evidence: options.evidence,
            isStreaming: options.isStreaming,
            role: 'assistant',
            source: options.source,
          },
        ];
      }

      nextMessages[lastIndex] = {
        ...latestMessage,
        content,
        evidence: options.evidence ?? latestMessage.evidence,
        isStreaming: options.isStreaming ?? latestMessage.isStreaming,
        source: options.source ?? latestMessage.source,
      };

      return nextMessages;
    });
  }, []);

  const submitQuestion = async (questionOverride?: string) => {
    const trimmedQuestion = (questionOverride ?? question).trim();

    if (!trimmedQuestion) {
      setError('질문을 입력해 주세요.');
      return;
    }

    setIsLoading(true);
    setIsFallbackLoading(false);
    setError('');
    setAnswer(null);
    setQuestion('');
    setMessages((currentMessages) => [
      ...currentMessages,
      {
        content: trimmedQuestion,
        createdAt: createNow(),
        role: 'user',
      },
      {
        content: '',
        createdAt: createNow(),
        isStreaming: true,
        role: 'assistant',
        source: 'llm',
      },
    ]);

    try {
      const request = {
        childId,
        question: trimmedQuestion,
      };

      const response = await askAiAssistantStream(request, {
        onDelta: (_delta, accumulatedAnswer) => {
          updateLatestAssistantMessage(accumulatedAnswer, {
            isStreaming: true,
            source: 'llm',
          });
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
          updateLatestAssistantMessage(finalResponse.answer, {
            evidence: finalResponse.evidence,
            isStreaming: false,
            source: finalResponse.source,
          });
          setIsFallbackLoading(false);
        },
      });

      setAnswer(response);
      updateLatestAssistantMessage(response.answer, {
        evidence: response.evidence,
        isStreaming: false,
        source: response.source,
      });
    } catch (requestError) {
      setMessages((currentMessages) => currentMessages.filter((message) => message.content.trim()));
      setError(requestError instanceof Error ? requestError.message : 'AI 응답을 불러오지 못했습니다.');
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
    isHistoryLoading,
    isLoading,
    loadMessages,
    messages,
    question,
    setQuestion,
    sourceLabel,
    submitQuestion,
  };
}
