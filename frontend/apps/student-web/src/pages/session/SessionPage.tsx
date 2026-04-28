import { router } from '../../router'
import {
  saveLearningSessionSelection,
  type LearningSessionId,
} from '../../features/session-flow/model/store'

const SESSION_OPTIONS = ['A', 'B', 'C'] as const

export function SessionPage() {
  return (
    <section className="screen session-screen">
      <div className="bubble-tail" />

      <div className="session-bubble">
        <h1>오늘의 학습 세션</h1>
        <p>시작할 세션을 골라주세요</p>

        <div className="session-row">
          {SESSION_OPTIONS.map((sessionId) => (
            <button
              aria-label={`세션 ${sessionId} 선택`}
              className="session-button"
              key={sessionId}
              onClick={() => {
                saveLearningSessionSelection(sessionId as LearningSessionId)
                router.navigate({ to: '/face-check' })
              }}
              type="button"
            >
              <span>세션</span>
              <strong>{sessionId}</strong>
            </button>
          ))}
        </div>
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
        <strong>가보자!</strong>
      </div>
    </section>
  )
}
