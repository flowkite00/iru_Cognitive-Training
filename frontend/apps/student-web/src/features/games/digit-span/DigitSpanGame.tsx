import { useMemo, useState } from 'react'

import { GameShell, ResultPanel } from '../../../shared/ui'
import './DigitSpanGame.css'

export function DigitSpanGame() {
  const sequence = useMemo(() => [4, 7, 2, 9], [])
  const [phase, setPhase] = useState<'intro' | 'listen' | 'input' | 'done'>('intro')
  const [entered, setEntered] = useState<number[]>([])

  const speak = () => {
    setEntered([])
    setPhase('listen')
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      sequence.forEach((digit, index) => {
        window.setTimeout(() => {
          const utterance = new SpeechSynthesisUtterance(String(digit))
          utterance.lang = 'ko-KR'
          utterance.rate = 0.8
          window.speechSynthesis.speak(utterance)
        }, index * 650)
      })
    }
    window.setTimeout(() => setPhase('input'), sequence.length * 650 + 300)
  }

  const press = (digit: number) => {
    if (phase !== 'input') return
    const next = [...entered, digit]
    setEntered(next)
    if (next.length === sequence.length) setPhase('done')
  }

  const score = entered.every((digit, index) => digit === sequence[index]) ? 1 : 0

  return (
    <GameShell activeGameId="digit-span" areaId="memory" isAreaComplete={phase === 'done'} title="숫자 따라하기">
      {phase === 'intro' ? (
        <div className="memory-intro digit-intro">
          <span>기억력</span>
          <h2>숫자 따라 말하기</h2>
          <p>들려주는 숫자를 순서대로 기억해서 누르고, 다음에는 거꾸로 누르는 연습을 해요.</p>
          <button className="dark-start-button" onClick={speak} type="button">
            시작하기
          </button>
        </div>
      ) : null}

      {phase === 'listen' ? (
        <div className="digit-board">
          <div className="digit-status">집중해서 숫자를 들어보아요</div>
          <div className="digit-listen-pulse">♪</div>
        </div>
      ) : null}

      {phase === 'input' || phase === 'done' ? (
        <div className="digit-board">
          <div className="digit-status">{phase === 'done' ? (score ? '순서대로 기억했어요' : '다시 문제에 도전') : '순서대로 눌러보세요'}</div>
          <div className="digit-slots">
            {sequence.map((_, slotIndex) => (
              <span className={entered[slotIndex] !== undefined ? 'filled' : ''} key={slotIndex}>
                {entered[slotIndex] ?? ''}
              </span>
            ))}
          </div>
          <div className="keypad digit-keypad">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
              <button key={digit} onClick={() => press(digit)} type="button">
                {digit}
              </button>
            ))}
          </div>
          {phase === 'done' ? <ResultPanel score={score} total={1} onRetry={speak} /> : null}
        </div>
      ) : null}
    </GameShell>
  )
}
