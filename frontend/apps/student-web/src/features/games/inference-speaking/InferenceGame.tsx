import { useState } from 'react'

import { GameShell, ResultPanel } from '../../../shared/ui'
import './InferenceGame.css'

const OPTIONS = ['우산을 챙겨요', '수영복을 입어요', '눈사람을 만들어요'] as const
const ANSWER = '우산을 챙겨요'

export function InferenceGame() {
  const [phase, setPhase] = useState<'intro' | 'question' | 'done'>('intro')
  const [selected, setSelected] = useState<string | null>(null)
  const isCorrect = selected === ANSWER

  const start = () => {
    setSelected(null)
    setPhase('question')
  }

  return (
    <GameShell activeGameId="inference-speaking" areaId="language" isAreaComplete={phase === 'done'} title="추론 말하기">
      {phase === 'intro' ? (
        <div className="language-intro">
          <span>언어</span>
          <h2>추론 말하기</h2>
          <p>상황을 듣고 알맞은 행동이나 말을 골라요.</p>
          <button className="dark-start-button" onClick={start} type="button">
            시작하기
          </button>
        </div>
      ) : null}

      {phase === 'question' ? (
        <div className="language-question-panel">
          <span>언어</span>
          <h2>추론 말하기</h2>
          <div className="language-passage">하늘이 어두워지고 비가 올 것 같아요. 무엇을 하면 좋을까요?</div>
          <div className="language-option-row">
            {OPTIONS.map((option) => (
              <button
                className={selected === option ? 'selected' : ''}
                key={option}
                onClick={() => setSelected(option)}
                type="button"
              >
                {option}
              </button>
            ))}
          </div>
          {selected ? (
            <div className="language-feedback">
              <ResultPanel score={isCorrect ? 1 : 0} total={1} onRetry={start} />
              <button className="dark-start-button" onClick={() => setPhase('done')} type="button">
                계속하기
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {phase === 'done' ? (
        <div className="language-intro">
          <span>언어</span>
          <h2>끝났어요!</h2>
          <p>추론 말하기 놀이를 마쳤어요.</p>
          <button className="dark-start-button" onClick={start} type="button">
            다시하기
          </button>
        </div>
      ) : null}
    </GameShell>
  )
}
