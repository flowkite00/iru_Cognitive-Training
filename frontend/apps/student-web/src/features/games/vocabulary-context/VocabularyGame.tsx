import { useState } from 'react'

import { GameShell, ResultPanel } from '../../../shared/ui'
import './VocabularyGame.css'

const OPTIONS = ['달린다', '먹었다', '잠들었다'] as const
const ANSWER = '먹었다'

export function VocabularyGame() {
  const [phase, setPhase] = useState<'intro' | 'question' | 'done'>('intro')
  const [selected, setSelected] = useState<string | null>(null)
  const isCorrect = selected === ANSWER

  const start = () => {
    setSelected(null)
    setPhase('question')
  }

  return (
    <GameShell activeGameId="vocabulary-context" areaId="language" isAreaComplete={phase === 'done'} title="어휘 문맥">
      {phase === 'intro' ? (
        <div className="language-intro">
          <span>언어</span>
          <h2>어휘 문맥</h2>
          <p>문장을 읽고 빈칸에 가장 잘 어울리는 말을 골라요.</p>
          <button className="dark-start-button" onClick={start} type="button">
            시작하기
          </button>
        </div>
      ) : null}

      {phase === 'question' ? (
        <div className="language-question-panel">
          <span>언어</span>
          <h2>어휘 문맥</h2>
          <div className="language-passage">토끼가 당근을 ____.</div>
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
          <p>어휘 문맥 놀이를 마쳤어요.</p>
          <button className="dark-start-button" onClick={start} type="button">
            다시하기
          </button>
        </div>
      ) : null}
    </GameShell>
  )
}
