import { useEffect, useRef, useState } from 'react'

import { memoryAssets } from '../../../assets'
import { GameShell, ResultPanel } from '../../../shared/ui'
import './NBackGame.css'

export function NBackGame() {
  const snacks = memoryAssets.nBack.snacks
  const [phase, setPhase] = useState<'intro' | 'show' | 'blank' | 'done'>('intro')
  const [index, setIndex] = useState(0)
  const [score, setScore] = useState(0)
  const answeredRef = useRef(false)

  useEffect(() => {
    if (phase === 'show') {
      answeredRef.current = false
      const timer = window.setTimeout(() => setPhase('blank'), 1300)
      return () => window.clearTimeout(timer)
    }

    if (phase === 'blank') {
      const timer = window.setTimeout(() => {
        if (index >= snacks.length - 1) {
          setPhase('done')
          return
        }
        setIndex((value) => value + 1)
        setPhase('show')
      }, 650)
      return () => window.clearTimeout(timer)
    }
  }, [index, phase, snacks.length])

  const start = () => {
    setIndex(0)
    setScore(0)
    setPhase('show')
  }

  const answer = () => {
    if (phase !== 'show' || answeredRef.current) return
    answeredRef.current = true

    if (index > 0 && snacks[index] === snacks[index - 1]) {
      setScore((value) => value + 1)
    }
  }

  return (
    <GameShell activeGameId="n-back" areaId="memory" isAreaComplete={phase === 'done'} title="N-Back">
      {phase === 'intro' ? (
        <div className="memory-intro">
          <span>기억력</span>
          <h2>N-Back</h2>
          <p>현재 간식이 바로 전에 본 간식과 같으면 눌러요.</p>
          <div className="snack-preview-row">
            {snacks.slice(0, 3).map((snack, snackIndex) => (
              <div className="snack-preview" key={`${snack}-${snackIndex}`}>
                <img alt="" src={snack} />
              </div>
            ))}
          </div>
          <div className="memory-hint-list">
            <p>- 간식을 잘 기억해요.</p>
            <p>- 바로 전에 본 간식과 같을 때만 눌러요.</p>
          </div>
          <button className="dark-start-button" onClick={start} type="button">
            시작하기
          </button>
        </div>
      ) : null}

      {phase === 'show' || phase === 'blank' ? (
        <div className="nback-store" style={{ backgroundImage: `url(${memoryAssets.nBack.store})` }}>
          <div className="nback-instruction">간식을 기억해요</div>
          {phase === 'show' ? (
            <button className="snack-button" onClick={answer} type="button">
              <img alt="snack" src={snacks[index]} />
            </button>
          ) : (
            <div className="blank-card" />
          )}
        </div>
      ) : null}

      {phase === 'done' ? (
        <div className="memory-intro">
          <span>기억력</span>
          <h2>끝났어요!</h2>
          <p>N-Back 놀이를 모두 마쳤어요.</p>
          <ResultPanel score={score} total={snacks.length - 1} onRetry={start} />
        </div>
      ) : null}
    </GameShell>
  )
}
