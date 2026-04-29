import { GameShell, ResultPanel } from '../../../../shared/ui'
import { useSituationalSpeakingPlay } from '../model/useSituationalSpeakingPlay'
import './SituationalSpeakingPlay.css'

export function SituationalSpeakingPlay() {
  const {
    choices,
    completeRound,
    currentProblem,
    phase,
    remainingCount,
    selectedChoice,
    selectedChoiceId,
    startGame,
  } = useSituationalSpeakingPlay()

  return (
    <GameShell
      activeGameId="situational-speaking"
      areaId="language"
      isAreaComplete={phase === 'done'}
      remainingCount={remainingCount}
      title="상황 말하기"
    >
      {phase === 'intro' ? (
        <div className="language-intro">
          <span>언어 인지</span>
          <h2>상황 말하기</h2>
          <p>상황을 보고 가장 알맞은 말을 골라주세요.</p>
          <img alt="" className="language-intro-image" src={currentProblem.contextImageUrl} />
          <button className="dark-start-button" onClick={startGame} type="button">
            시작하기
          </button>
        </div>
      ) : null}

      {phase === 'playing' ? (
        <div className="language-question-panel">
          <span>언어 인지</span>
          <h2>상황 말하기</h2>
          <img alt="" className="language-scene-image" src={currentProblem.contextImageUrl} />
          <div className="language-passage">{currentProblem.situation}</div>
          <div className="language-option-row">
            {choices.map((choice) => (
              <button
                className={selectedChoiceId === choice.id ? 'selected' : ''}
                key={choice.id}
                onClick={() => completeRound(choice)}
                type="button"
              >
                {choice.text}
              </button>
            ))}
          </div>
          {selectedChoice ? <div className="language-feedback">선택했어요</div> : null}
        </div>
      ) : null}

      {phase === 'done' ? (
        <div className="language-intro">
          <span>언어 인지</span>
          <h2>완료했어요!</h2>
          <p>상황 말하기 게임이 끝났어요.</p>
          <ResultPanel score={1} total={1} onRetry={startGame} />
        </div>
      ) : null}
    </GameShell>
  )
}
