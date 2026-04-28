import { useState } from 'react'

import { languageAssets } from '../../../assets'
import { GameShell, ResultPanel } from '../../../shared/ui'
import './SituationGame.css'

const OPTIONS = ['고마워', '잘 자', '미안해'] as const
const ANSWER = '고마워'

export function SituationGame() {
  const [phase, setPhase] = useState<'intro' | 'question' | 'done'>('intro')
  const [selected, setSelected] = useState<string | null>(null)
  const isCorrect = selected === ANSWER

  const start = () => {
    setSelected(null)
    setPhase('question')
  }

  return (
    <GameShell activeGameId="situational-speaking" areaId="language" isAreaComplete={phase === 'done'} title="상황 말하기">
      {phase === 'intro' ? (
        <div className="language-intro">
          <span>언어</span>
          <h2>상황 말하기</h2>
          <p>상황에 맞는 말을 골라요.</p>
          <img alt="" className="language-intro-image" src={languageAssets.situationalSpeaking.animalCast} />
          <button className="dark-start-button" onClick={start} type="button">
            시작하기
          </button>
        </div>
      ) : null}

      {phase === 'question' ? (
        <div className="language-question-panel">
          <span>언어</span>
          <h2>상황 말하기</h2>
          <img alt="" className="language-scene-image" src={languageAssets.situationalSpeaking.animalCast} />
          <div className="language-passage">친구가 장난감을 빌려줬어요. 어떤 말을 하면 좋을까요?</div>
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
          <p>상황 말하기 놀이를 마쳤어요.</p>
          <button className="dark-start-button" onClick={start} type="button">
            다시하기
          </button>
        </div>
      ) : null}
    </GameShell>
  )
}
