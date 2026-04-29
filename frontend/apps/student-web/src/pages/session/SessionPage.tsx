import { useState } from 'react'

import {
  getTrainingSessionNo,
  saveLearningSessionSelection,
  type LearningSessionId,
} from '../../features/session-flow/model/store'
import { router } from '../../router'
import { startTrainingSession } from '../../shared/api/trainingSession'

const SESSION_OPTIONS = ['A', 'B', 'C'] as const

export function SessionPage() {
  const [selectedSessionId, setSelectedSessionId] = useState<LearningSessionId | null>(null)
  const [error, setError] = useState('')

  const selectSession = async (sessionId: LearningSessionId) => {
    const childId = Number(sessionStorage.getItem('childId'))

    if (!Number.isInteger(childId) || childId <= 0) {
      setError('학생 정보가 없어요. 나이 입력부터 다시 진행해 주세요.')
      router.navigate({ to: '/' })
      return
    }

    try {
      setError('')
      setSelectedSessionId(sessionId)

      const backendSession = await startTrainingSession(getTrainingSessionNo(sessionId), childId)

      saveLearningSessionSelection(sessionId, backendSession)
      router.navigate({ to: '/face-check' })
    } catch (startSessionError) {
      console.error(startSessionError)
      setError('세션을 시작하지 못했어요. 백엔드 실행 상태를 확인해 주세요.')
    } finally {
      setSelectedSessionId(null)
    }
  }

  return (
    <section className="screen session-screen">
      <div className="bubble-tail" />

      <div className="session-bubble">
        <h1>학습 세션 선택</h1>
        <p>선택한 세션 번호로 백엔드 훈련 세션을 시작해요.</p>

        <div className="session-row">
          {SESSION_OPTIONS.map((sessionId) => (
            <button
              aria-label={`세션 ${sessionId} 선택`}
              className="session-button"
              disabled={selectedSessionId !== null}
              key={sessionId}
              onClick={() => {
                void selectSession(sessionId)
              }}
              type="button"
            >
              <span>{selectedSessionId === sessionId ? '시작 중' : '세션'}</span>
              <strong>{sessionId}</strong>
            </button>
          ))}
        </div>
        {error ? <p className="form-error">{error}</p> : null}
      </div>

      <div className="session-character" aria-hidden="true">
        <div className="character-shadow" />
        <div className="character-body">
          <div className="character-face">
            <span className="character-eye-left" />
            <span className="character-eye-right" />
            <span className="character-mouth" />
          </div>
        </div>
        <strong>준비됐어요!</strong>
      </div>
    </section>
  )
}
