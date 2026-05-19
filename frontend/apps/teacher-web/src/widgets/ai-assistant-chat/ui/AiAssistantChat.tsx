import { Bot, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';

import './AiAssistantChat.css';

import { useAiAssistant } from '@/features/ai-assistant';
import { Button, Card, Typography } from '@/shared/ui';

type AiAssistantChatProps = {
  childId: number;
  childName: string;
};

function getAssistantStatusLabel(isFallbackLoading: boolean, sourceLabel: string) {
  if (isFallbackLoading) {
    return '재시도 중';
  }

  if (sourceLabel === '대기') {
    return '대기 중';
  }

  if (sourceLabel === 'AI 답변' || sourceLabel === '응답 거부') {
    return sourceLabel;
  }

  return '데이터 요약';
}

export function AiAssistantChat({ childId, childName }: AiAssistantChatProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [lastQuestion, setLastQuestion] = useState('');
  const assistant = useAiAssistant({
    childId,
    childName,
  });
  const statusLabel = getAssistantStatusLabel(assistant.isFallbackLoading, assistant.sourceLabel);

  const submitQuestion = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLastQuestion(assistant.question.trim());
    void assistant.submitQuestion();
    assistant.setQuestion('');
  };

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;

      if (
        !isOpen ||
        target?.closest('.ai-assistant__panel') ||
        target?.closest('.ai-assistant__launcher')
      ) {
        return;
      }

      setIsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <section className={`ai-assistant${isOpen ? ' is-open' : ''}`} aria-label="AI 상담 어시스턴트">
      {isOpen ? (
        <Card className="ai-assistant__panel" role="dialog" aria-labelledby="ai-assistant-title">
          <header className="ai-assistant__header">
            <div className="ai-assistant__identity" aria-hidden="true">
              <Bot />
            </div>
            <div className="ai-assistant__title-group">
              <Typography as="h2" id="ai-assistant-title" variant="h2">
                E-AI 상담 도우미
              </Typography>
              <Typography variant="muted">
                {childName} 아동의 학습, 주의, 훈련 방향을 바로 물어보세요.
              </Typography>
            </div>
            <button
              aria-label="AI 상담 도우미 닫기"
              className="ai-assistant__close"
              onClick={() => setIsOpen(false)}
              type="button"
            >
              <X aria-hidden="true" />
            </button>
          </header>

          <div className="ai-assistant__conversation" aria-live="polite">
            <article className="ai-assistant__message ai-assistant__message--assistant">
              <span className="ai-assistant__message-icon" aria-hidden="true">
                <Sparkles />
              </span>
              <div className="ai-assistant__bubble">
                <p>
                  안녕하세요. <strong>E-AI</strong>입니다.
                </p>
                <p>
                  최근 훈련 기록과 주의 흐름을 바탕으로 상담에 필요한 요약을
                  도와드릴게요.
                </p>
              </div>
            </article>

            {lastQuestion ? (
              <article className="ai-assistant__message ai-assistant__message--user">
                <div className="ai-assistant__bubble">{lastQuestion}</div>
              </article>
            ) : null}

            {assistant.isLoading && !assistant.answer ? (
              <article className="ai-assistant__message ai-assistant__message--assistant">
                <span className="ai-assistant__message-icon" aria-hidden="true">
                  <Sparkles />
                </span>
                <div className="ai-assistant__bubble ai-assistant__bubble--loading">
                  {assistant.isFallbackLoading ? '응답을 다시 확인하는 중입니다' : '답변을 정리하는 중입니다'}
                  <span aria-hidden="true" />
                </div>
              </article>
            ) : null}

            {assistant.answer ? (
              <article className="ai-assistant__message ai-assistant__message--assistant">
                <span className="ai-assistant__message-icon" aria-hidden="true">
                  <Sparkles />
                </span>
                <div className="ai-assistant__bubble">
                  <p className="ai-assistant__answer-text">
                    {assistant.answer.answer}
                    {assistant.isLoading ? (
                      <span className="ai-assistant__stream-cursor" aria-hidden="true" />
                    ) : null}
                  </p>

                  {assistant.isFallbackLoading ? (
                    <p className="ai-assistant__fallback-note">
                      응답을 다시 확인하는 중입니다.
                    </p>
                  ) : null}

                  {assistant.answer.evidence.length ? (
                    <ul className="ai-assistant__evidence" aria-label="답변 근거">
                      {assistant.answer.evidence.slice(0, 4).map((item, index) => (
                        <li className="ai-assistant__evidence-item" key={`${item.label}-${index}`}>
                          <span>{item.label}</span>
                          <strong>{item.value}</strong>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </article>
            ) : null}

            {assistant.error ? (
              <p className="ai-assistant__error" role="alert">
                {assistant.error}
              </p>
            ) : null}
          </div>

          <div className="ai-assistant__suggestions" aria-label="추천 질문">
            {[
              '최근 약한 영역 알려줘',
              '다음 훈련 방향 추천해줘',
              '주의 집중 변화 요약해줘',
            ].map((suggestion) => (
              <button
                className="ai-assistant__suggestion"
                key={suggestion}
                onClick={() => assistant.setQuestion(`${childName} ${suggestion}`)}
                type="button"
              >
                {suggestion}
              </button>
            ))}
          </div>

          <form className="ai-assistant__form" onSubmit={submitQuestion}>
            <label className="ai-assistant__field">
              <textarea
                className="ai-assistant__textarea"
                onChange={(event) => assistant.setQuestion(event.target.value)}
                placeholder={`${childName}의 최근 주의 흐름과 다음 훈련 방향`}
                rows={3}
                value={assistant.question}
              />
            </label>

            <Button
              aria-label="질문 보내기"
              className="ai-assistant__send"
              disabled={!assistant.canSubmit}
              size="icon"
              type="submit"
            >
              <Send aria-hidden="true" />
            </Button>
          </form>
        </Card>
      ) : null}

      <button
        aria-expanded={isOpen}
        aria-label={isOpen ? 'AI 상담 도우미 런처 접기' : 'AI 상담 도우미 열기'}
        className="ai-assistant__launcher"
        onClick={() => setIsOpen((current) => !current)}
        type="button"
      >
        <span className="ai-assistant__launcher-icon" aria-hidden="true">
          <Bot />
        </span>
        <span className="ai-assistant__launcher-text">
          <strong>E-AI</strong>
          <span>{statusLabel}</span>
        </span>
      </button>
    </section>
  );
}
