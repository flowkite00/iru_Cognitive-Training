import type { FormEvent } from 'react';

import './AiAssistantChat.css';

import { useAiAssistant } from '@/features/ai-assistant';
import { Button, Card, Typography } from '@/shared/ui';

type AiAssistantChatProps = {
  childId: number;
  childName: string;
};

export function AiAssistantChat({ childId, childName }: AiAssistantChatProps) {
  const assistant = useAiAssistant({
    childId,
    childName,
  });

  const submitQuestion = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void assistant.submitQuestion();
  };

  return (
    <section className="ai-assistant" aria-labelledby="ai-assistant-title">
      <Card className="ai-assistant__card">
        <header className="ai-assistant__header">
          <div className="ai-assistant__title-group">
            <Typography as="h2" id="ai-assistant-title" variant="h2">
              AI counselor assistant
            </Typography>
            <Typography variant="muted">
              Ask naturally, such as &quot;May 6 attention&quot; or &quot;recent weak areas&quot;.
            </Typography>
          </div>
          <span className="ai-assistant__badge">{assistant.sourceLabel}</span>
        </header>

        <form className="ai-assistant__form" onSubmit={submitQuestion}>
          <label className="ai-assistant__field">
            <span className="ai-assistant__label">Question</span>
            <textarea
              className="ai-assistant__textarea"
              onChange={(event) => assistant.setQuestion(event.target.value)}
              placeholder={`${childName} May 6 attention and next training direction`}
              value={assistant.question}
            />
          </label>

          <div className="ai-assistant__actions">
            {assistant.error ? <p className="ai-assistant__error">{assistant.error}</p> : null}
            <Button disabled={!assistant.canSubmit} type="submit">
              {assistant.isLoading ? 'Generating' : 'Ask'}
            </Button>
          </div>
        </form>

        {assistant.answer ? (
          <div className="ai-assistant__answer" aria-live="polite">
            <Typography as="p" className="ai-assistant__answer-text">
              {assistant.answer.answer}
            </Typography>

            {assistant.answer.evidence.length ? (
              <ul className="ai-assistant__evidence" aria-label="Answer evidence">
                {assistant.answer.evidence.slice(0, 6).map((item, index) => (
                  <li className="ai-assistant__evidence-item" key={`${item.label}-${index}`}>
                    <span>{item.label}</span>
                    <span className="ai-assistant__evidence-value">{item.value}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </Card>
    </section>
  );
}
