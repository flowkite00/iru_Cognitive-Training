import { useEffect, useMemo, useState } from 'react'

import { memoryAssets } from '../../../assets'
import { GameShell, ResultPanel } from '../../../shared/ui'
import './StarPositionGame.css'

export function StarPositionGame() {
  const [roundSeed, setRoundSeed] = useState(0)
  const pattern = useMemo(() => createStarPattern(roundSeed), [roundSeed])
  const [phase, setPhase] = useState<'intro' | 'memorize' | 'recall' | 'done'>('intro')
  const [selected, setSelected] = useState<number[]>([])

  useEffect(() => {
    if (phase === 'memorize') {
      const timer = window.setTimeout(() => setPhase('recall'), 2000)
      return () => window.clearTimeout(timer)
    }
  }, [phase])

  const start = () => {
    setSelected([])
    setRoundSeed((value) => value + 1)
    setPhase('memorize')
  }

  const toggle = (cell: number) => {
    if (phase !== 'recall') return
    const next = selected.includes(cell) ? selected.filter((item) => item !== cell) : [...selected, cell]
    setSelected(next)
    if (next.length === pattern.length) setPhase('done')
  }

  const correct = pattern.every((cell) => selected.includes(cell))

  return (
    <GameShell activeGameId="star-position" areaId="memory" isAreaComplete={phase === 'done'} title="별 위치 기억">
      {phase === 'intro' ? (
        <div className="memory-intro star-intro">
          <span>기억력</span>
          <h2>별 위치 기억하기</h2>
          <p>반짝이는 별의 위치와 순서를 기억했다가 같은 순서로 눌러요.</p>
          <div className="star-demo-row">
            {[0, 1, 2].map((slotIndex) => (
              <div className="star-demo-slot" key={slotIndex}>
                {slotIndex === 1 ? <img alt="" src={memoryAssets.starPosition.stars[0]} /> : null}
              </div>
            ))}
          </div>
          <button className="dark-start-button" onClick={start} type="button">
            시작하기
          </button>
        </div>
      ) : null}

      {phase !== 'intro' ? (
        <div className="star-board">
          {phase !== 'done' ? <p>{phase === 'memorize' ? '별 위치를 기억해보아요' : '이제 별이 반짝인 순서대로 별을 눌러보아요'}</p> : null}
          <div className="memory-grid star-memory-grid">
            {Array.from({ length: 9 }, (_, cellIndex) => (
              <button
                className={`${phase === 'memorize' && pattern.includes(cellIndex) ? 'on' : ''} ${selected.includes(cellIndex) ? 'selected' : ''}`}
                key={cellIndex}
                onClick={() => toggle(cellIndex)}
                type="button"
              >
                <img alt="" src={memoryAssets.starPosition.stars[cellIndex % memoryAssets.starPosition.stars.length]} />
              </button>
            ))}
          </div>
          {phase === 'done' ? <ResultPanel score={correct ? 1 : 0} total={1} onRetry={start} /> : null}
        </div>
      ) : null}
    </GameShell>
  )
}

function createStarPattern(seed: number) {
  const base = [1, 4, 7]
  return base.map((value) => (value + seed) % 9)
}
