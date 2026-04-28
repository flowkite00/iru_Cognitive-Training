import { Link } from '@tanstack/react-router'
import { useEffect } from 'react'

import { getArea, type AreaId } from '../../entities/training'
import {
  getAssignedTrainingGame,
  getTrainingFlowState,
  isTrainingAreaPlayable,
} from '../../features/session-flow/model/store'
import { router } from '../../router'

export function AreaPage({ areaId }: { areaId: AreaId }) {
  const area = getArea(areaId)
  const flowState = getTrainingFlowState()
  const assignedGame = getAssignedTrainingGame(areaId)
  const isPlayableArea = isTrainingAreaPlayable(areaId)

  useEffect(() => {
    if (flowState?.completedAt) {
      router.navigate({ replace: true, to: '/complete' })
      return
    }

    if (!isPlayableArea) {
      router.navigate({ replace: true, to: '/main' })
      return
    }

    if (assignedGame) {
      router.navigate({ replace: true, to: assignedGame.route })
    }
  }, [assignedGame, flowState?.completedAt, isPlayableArea])

  if (flowState && (!isPlayableArea || assignedGame || flowState.completedAt)) {
    return null
  }

  return (
    <section className={`screen area-screen ${areaId}`}>
      <div className="area-nav-row">
        <Link className="area-back-button" to="/main">
          메인으로
        </Link>

        <div className="area-game-buttons">
          {area.games.map((game) => (
            <Link
              aria-label={`${area.title} ${game.order}번 게임`}
              className="area-game-button"
              key={game.id}
              to={game.route}
            >
              {game.order}
            </Link>
          ))}
        </div>
      </div>

      <div className="area-header">
        <div className="time-bar" aria-hidden="true">
          <div className="time-bar-fill" />
        </div>
        <div className="time-box">12</div>
      </div>

      <div className="area-play-panel">
        <div className="area-placeholder">
          <span>{area.title}</span>
          <strong>게임 번호를 선택해 주세요.</strong>
          <p>위의 1, 2, 3 버튼을 눌러 게임을 볼 수 있어요.</p>
        </div>

        <div className="remaining-box">
          <span>남은 문제</span>
          <strong>6</strong>
        </div>
      </div>
    </section>
  )
}
