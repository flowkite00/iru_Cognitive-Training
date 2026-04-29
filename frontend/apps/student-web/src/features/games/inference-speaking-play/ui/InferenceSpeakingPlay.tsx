import { GameShell, ResultPanel } from '../../../../shared/ui'
import { useInferenceSpeakingPlay } from '../model/useInferenceSpeakingPlay'
import './InferenceSpeakingPlay.css'

export function InferenceSpeakingPlay() {
  const {
    currentQuestion,
    phase,
    remainingCount,
    secondsLeft,
    selectOption,
    selectedOptionId,
    startGame,
  } = useInferenceSpeakingPlay()

  return (
    <GameShell
      activeGameId="inference-speaking"
      areaId="language"
      isAreaComplete={phase === 'done'}
      remainingCount={remainingCount}
      title="추론 말하기"
    >
      {phase === 'intro' ? (
        <div className="language-intro">
          <span>언어 인지</span>
          <h2>추론 말하기</h2>
          <p>짧은 이야기를 읽고 상황에 맞는 답을 골라주세요.</p>
          <button className="dark-start-button" onClick={startGame} type="button">
            시작하기
          </button>
        </div>
      ) : null}

      {phase === 'question' && currentQuestion ? (
        <div className="language-question-panel">
          <span>언어 인지</span>
          <h2>{currentQuestion.question}</h2>
          <div className="language-timer">남은 시간 {secondsLeft}</div>
          <div className="language-passage">{currentQuestion.passage}</div>
          <div className="language-option-row">
            {currentQuestion.options.map((option) => (
              <button
                className={selectedOptionId === option.id ? 'selected' : ''}
                key={option.id}
                onClick={() => selectOption(option.id)}
                type="button"
              >
                {option.text}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {phase === 'done' ? (
        <div className="language-intro">
          <span>언어 인지</span>
          <h2>완료했어요!</h2>
          <p>추론 말하기 게임이 끝났어요.</p>
          <ResultPanel score={1} total={1} onRetry={startGame} />
        </div>
      ) : null}
    </GameShell>
  )
}
