import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

import { mapAssets } from '../../assets'
import type { AreaId } from '../../entities/training'
import {
  clearSessionFlow,
  getActiveTrainingAreaId,
  getAssignedTrainingGame,
  getTrainingFlowState,
} from '../../features/session-flow/model/store'
import { router } from '../../router'

type MainArea = {
  id: AreaId
  image: string
  label: string
  route: string
  className: string
}

const MAIN_AREAS: MainArea[] = [
  {
    id: 'attention',
    image: mapAssets.focusSection,
    label: '주의력',
    route: '/areas/attention',
    className: 'area-pos-0',
  },
  {
    id: 'memory',
    image: mapAssets.memorySection,
    label: '기억력',
    route: '/areas/memory',
    className: 'area-pos-1',
  },
  {
    id: 'language',
    image: mapAssets.languageSection,
    label: '언어',
    route: '/areas/language',
    className: 'area-pos-2',
  },
  {
    id: 'problem-solving',
    image: mapAssets.problemSolvingSection,
    label: '문제해결',
    route: '/areas/problem-solving',
    className: 'area-pos-3',
  },
]

export function MainPage() {
  const [revision, setRevision] = useState(0)
  const flowState = getTrainingFlowState()
  const activeAreaId = getActiveTrainingAreaId()

  useEffect(() => {
    setRevision((current) => current + 1)
  }, [])

  useEffect(() => {
    if (flowState?.completedAt) {
      router.navigate({ replace: true, to: '/complete' })
    }
  }, [flowState?.completedAt, revision])

  return (
    <section className="screen map-screen">
      <div className="map-board" style={{ backgroundImage: `url(${mapAssets.background})` }}>
        {MAIN_AREAS.map((area) => {
          const isEnabled = !flowState || activeAreaId === area.id

          return (
            <Link
              aria-disabled={!isEnabled}
              aria-label={`${area.label} 영역 선택`}
              className={`map-area ${area.className} ${flowState && activeAreaId === area.id ? 'is-active' : ''} ${
                isEnabled ? '' : 'is-disabled'
              }`}
              key={area.id}
              onClick={(event) => {
                if (!flowState) return

                event.preventDefault()

                if (!isEnabled) return

                const assignedGame = getAssignedTrainingGame(area.id)
                if (assignedGame) {
                  router.navigate({ to: assignedGame.route })
                }
              }}
              to={area.route}
            >
              <img alt="" className="building-image" src={area.image} />
              <strong>{area.label}</strong>
            </Link>
          )
        })}

        <Link
          className="login-debug-link"
          onClick={() => {
            clearSessionFlow()
          }}
          to="/"
        >
          처음으로
        </Link>
      </div>
    </section>
  )
}
