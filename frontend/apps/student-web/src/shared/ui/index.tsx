import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { getArea, type AreaId, type GameId } from '../../entities/training'
import {
  completeBackendTrainingSession,
  completeTrainingArea,
  getAssignedTrainingGame,
  getTrainingFlowState,
  isTrainingAreaPlayable,
  submitAssignedTrainingGameResults,
} from '../../features/session-flow/model/store'
import { router } from '../../router'

export function GameShell({
  activeGameId,
  areaId,
  children,
  isAreaComplete = false,
  remainingCount = 6,
  title,
}: {
  activeGameId?: GameId
  areaId: AreaId
  children?: ReactNode
  isAreaComplete?: boolean
  remainingCount?: number
  title: string
}) {
  const area = getArea(areaId)
  const activeGame = activeGameId
    ? area.games.find((game) => game.id === activeGameId)
    : area.games.find((game) => game.title === title)
  const assignedGame = getAssignedTrainingGame(areaId)
  const flowState = getTrainingFlowState()
  const isPlayableArea = isTrainingAreaPlayable(areaId)
  const shouldShowCompletionOverlay = isAreaComplete || (!!activeGame && !children)

  useEffect(() => {
    if (flowState?.completedAt) {
      router.navigate({ replace: true, to: '/complete' })
      return
    }

    if (!isPlayableArea) {
      router.navigate({ replace: true, to: '/main' })
      return
    }

    if (assignedGame && activeGame?.id !== assignedGame.id) {
      router.navigate({ replace: true, to: assignedGame.route })
      return
    }

    if (activeGameId && !activeGame) {
      router.navigate({ replace: true, to: '/main' })
    }
  }, [activeGame, activeGameId, assignedGame, flowState?.completedAt, isPlayableArea])

  const handleCompletionClick = async () => {
    await submitAssignedTrainingGameResults(areaId)
    const target = completeTrainingArea(areaId)

    if (target.status === 'all-complete') {
      await completeBackendTrainingSession()
    }

    router.navigate({ replace: true, to: target.status === 'all-complete' ? '/complete' : '/main' })
  }

  if ((activeGameId && !activeGame) || flowState?.completedAt || !isPlayableArea) {
    return null
  }

  return (
    <section className={`screen game-screen ${areaId}`}>
      <div className="area-header">
        <div className="time-bar" aria-hidden="true">
          <div className="time-bar-fill" />
        </div>
        <div className="time-box">12</div>
      </div>

      <div className="game-stage">
        {children ?? (
          <div className="area-placeholder">
            <span>{area.title}</span>
            <strong>{activeGame ? activeGame.title : '배정된 게임을 준비하고 있어요.'}</strong>
            <p>{activeGame ? '이 위치에 실제 게임 화면이 들어갑니다.' : '메인 화면에서 현재 영역을 선택하면 게임이 시작됩니다.'}</p>
          </div>
        )}

        <div className="remaining-box">
          <span>남은 문제</span>
          <strong>{remainingCount}</strong>
        </div>

        {shouldShowCompletionOverlay ? (
          <div className="completion-overlay">
            <strong>좋아요!</strong>
            <p>이 영역의 게임을 마쳤어요.</p>
            <button className="dark-start-button" onClick={handleCompletionClick} type="button">
              다음으로
            </button>
          </div>
        ) : null}
      </div>
    </section>
  )
}

export function IntroPanel({ onStart, text }: { onStart: () => void; text: string }) {
  return (
    <div className="intro-panel">
      <p>{text}</p>
      <button className="primary-button" onClick={onStart} type="button">
        시작하기
      </button>
    </div>
  )
}

export function ResultPanel({
  onRetry,
  score,
  total,
}: {
  onRetry: () => void
  score: number
  total: number
}) {
  return (
    <div className="result-panel">
      <strong>
        {score} / {total}
      </strong>
      <p>{score === total ? '잘했어요!' : '한 번 더 해볼까요?'}</p>
      <button className="primary-button" onClick={onRetry} type="button">
        다시하기
      </button>
    </div>
  )
}

export function ChoiceGame({
  answer,
  areaId,
  choices,
  prompt,
  title,
}: {
  answer: string
  areaId: AreaId
  choices: readonly string[]
  prompt: string
  title: string
}) {
  const [selected, setSelected] = useState<string | null>(null)
  const isCorrect = selected === answer

  return (
    <GameShell areaId={areaId} isAreaComplete={!!selected} title={title}>
      <div className="question-card">
        <p>{prompt}</p>
        <div className="choice-row">
          {choices.map((choice) => (
            <button
              className={selected === choice ? 'selected' : ''}
              key={choice}
              onClick={() => setSelected(choice)}
              type="button"
            >
              {choice}
            </button>
          ))}
        </div>
      </div>
      {selected ? <ResultPanel score={isCorrect ? 1 : 0} total={1} onRetry={() => setSelected(null)} /> : null}
    </GameShell>
  )
}

export function ImageChoiceGame({
  answer,
  areaId,
  choices,
  prompt,
  questionImage,
  title,
}: {
  answer: string
  areaId: AreaId
  choices: readonly string[]
  prompt: string
  questionImage: string
  title: string
}) {
  const [selected, setSelected] = useState<string | null>(null)
  const isCorrect = selected === answer

  return (
    <GameShell areaId={areaId} isAreaComplete={!!selected} title={title}>
      <div className="image-question-card">
        <p>{prompt}</p>
        <img alt="" className="question-image" src={questionImage} />
        <div className="image-choice-row">
          {choices.map((choice) => (
            <button
              className={selected === choice ? 'selected' : ''}
              key={choice}
              onClick={() => setSelected(choice)}
              type="button"
            >
              {isImagePath(choice) ? <img alt="" src={choice} /> : <span>{choice}</span>}
            </button>
          ))}
        </div>
      </div>
      {selected ? <ResultPanel score={isCorrect ? 1 : 0} total={1} onRetry={() => setSelected(null)} /> : null}
    </GameShell>
  )
}

function isImagePath(value: string) {
  return /\.(avif|gif|jpe?g|png|svg|webp)(\?|$)/i.test(value)
}

export function Mascot({ label }: { label?: string }) {
  return (
    <div className="friend" aria-hidden="true">
      <span />
      {label ? <strong>{label}</strong> : null}
    </div>
  )
}

export function Decorations() {
  return (
    <>
      <div className="decor decor-gold decor-one" />
      <div className="decor decor-gold decor-three" />
      <div className="decor decor-green decor-two" />
      <div className="decor decor-green decor-four" />
    </>
  )
}
