import { useState } from 'react'

import { problemSolvingAssets } from '../../../assets'
import { GameShell, ResultPanel } from '../../../shared/ui'
import './PuzzleMatchGame.css'

export function PuzzleMatchGame() {
  return (
    <PatternChoiceGame
      activeGameId="puzzle-match"
      answer={problemSolvingAssets.puzzle.answer}
      boardImage={problemSolvingAssets.puzzle.board}
      description="퍼즐 조각의 모양을 보고 알맞은 조각을 찾아요."
      options={problemSolvingAssets.puzzle.options}
      title="퍼즐 맞추기"
    />
  )
}

function PatternChoiceGame({
  activeGameId,
  answer,
  boardImage,
  description,
  options,
  title,
}: {
  activeGameId: 'raven-matrices' | 'puzzle-match'
  answer: string
  boardImage: string
  description: string
  options: readonly string[]
  title: string
}) {
  const [phase, setPhase] = useState<'intro' | 'play' | 'done'>('intro')
  const [selected, setSelected] = useState<string | null>(null)
  const isCorrect = selected === answer

  const start = () => {
    setSelected(null)
    setPhase('play')
  }

  return (
    <GameShell activeGameId={activeGameId} areaId="problem-solving" isAreaComplete={phase === 'done'} title={title}>
      {phase === 'intro' ? (
        <div className="problem-intro">
          <span>문제해결</span>
          <h2>{title}</h2>
          <p>{description}</p>
          <div className="pattern-preview">
            <img alt="" src={boardImage} />
            <div>
              {options.slice(0, 2).map((option) => (
                <img alt="" key={option} src={option} />
              ))}
            </div>
          </div>
          <button className="dark-start-button" onClick={start} type="button">
            시작하기
          </button>
        </div>
      ) : null}

      {phase === 'play' ? (
        <div className="pattern-play-panel">
          <h2>알맞은 퍼즐 조각을 고르세요.</h2>
          <div className="pattern-board-frame">
            <img alt="" src={boardImage} />
          </div>
          <div className="pattern-options">
            {options.map((option, index) => (
              <button
                className={selected === option ? 'selected' : ''}
                key={option}
                onClick={() => setSelected(option)}
                type="button"
              >
                <span>{index + 1}</span>
                <img alt="" src={option} />
              </button>
            ))}
          </div>
          {selected ? (
            <div className="pattern-feedback">
              <ResultPanel score={isCorrect ? 1 : 0} total={1} onRetry={start} />
              <button className="dark-start-button" onClick={() => setPhase('done')} type="button">
                계속하기
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {phase === 'done' ? (
        <div className="problem-intro">
          <span>문제해결</span>
          <h2>끝났어요!</h2>
          <p>{title} 놀이를 마쳤어요.</p>
          <button className="dark-start-button" onClick={start} type="button">
            다시하기
          </button>
        </div>
      ) : null}
    </GameShell>
  )
}
