import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { getArea, type AreaId, type GameId } from '../../entities/training'
import { AttentionCameraLayer } from '../../features/attention-monitoring/ui/AttentionCameraLayer'
import {
  completeBackendTrainingSession,
  completeTrainingArea,
  getAssignedTrainingGame,
  getTrainingFlowState,
  isTrainingAreaPlayable,
  submitAttentionForArea,
  submitAssignedTrainingGameResults,
} from '../../features/session-flow/model/store'
import { router } from '../../router'

const GAME_SHELL_TEXT = {
  assignedGamePreparing: '\uBC30\uC815\uB41C \uAC8C\uC784\uC744 \uC900\uBE44\uD558\uACE0 \uC788\uC5B4\uC694.',
  completeBody: '\uC774 \uC601\uC5ED\uC758 \uAC8C\uC784\uC744 \uB9C8\uCCE4\uC5B4\uC694.',
  completeButton: '\uB2E4\uC74C\uC73C\uB85C',
  completeTitle: '\uC88B\uC544\uC694!',
  placeholderBody: '\uC774 \uC704\uCE58\uC5D0 \uC2E4\uC81C \uAC8C\uC784 \uD654\uBA74\uC774 \uB4E4\uC5B4\uAC11\uB2C8\uB2E4.',
  remainingLabel: '\uB0A8\uC740 \uBB38\uC81C',
  retry: '\uB2E4\uC2DC\uD558\uAE30',
  selectGuideBody:
    '\uBA54\uC778 \uD654\uBA74\uC5D0\uC11C \uD604\uC7AC \uC601\uC5ED\uC744 \uC120\uD0DD\uD558\uBA74 \uAC8C\uC784\uC774 \uC2DC\uC791\uB429\uB2C8\uB2E4.',
  start: '\uC2DC\uC791\uD558\uAE30',
  tryAgain: '\uD55C \uBC88 \uB354 \uD574\uBCFC\uAE4C\uC694?',
  wellDone: '\uC798\uD588\uC5B4\uC694!',
} as const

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
  const shouldMonitorAttention =
    flowState != null &&
    activeGame != null &&
    isPlayableArea &&
    !shouldShowCompletionOverlay &&
    flowState.completedAt == null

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
    await submitAttentionForArea(areaId)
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
            <strong>{activeGame ? activeGame.title : GAME_SHELL_TEXT.assignedGamePreparing}</strong>
            <p>{activeGame ? GAME_SHELL_TEXT.placeholderBody : GAME_SHELL_TEXT.selectGuideBody}</p>
          </div>
        )}

        <div className="remaining-box">
          <span>{GAME_SHELL_TEXT.remainingLabel}</span>
          <strong>{remainingCount}</strong>
        </div>

        {shouldShowCompletionOverlay ? (
          <div className="completion-overlay">
            <strong>{GAME_SHELL_TEXT.completeTitle}</strong>
            <p>{GAME_SHELL_TEXT.completeBody}</p>
            <button className="dark-start-button" onClick={handleCompletionClick} type="button">
              {GAME_SHELL_TEXT.completeButton}
            </button>
          </div>
        ) : null}

        {shouldMonitorAttention ? (
          <AttentionCameraLayer
            areaId={areaId}
            gameId={activeGame.id}
            isActive={shouldMonitorAttention}
            sessionId={flowState.sessionId}
          />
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
        {GAME_SHELL_TEXT.start}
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
      <p>{score === total ? GAME_SHELL_TEXT.wellDone : GAME_SHELL_TEXT.tryAgain}</p>
      <button className="primary-button" onClick={onRetry} type="button">
        {GAME_SHELL_TEXT.retry}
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
