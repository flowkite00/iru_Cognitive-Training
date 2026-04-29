import { GameShell, ResultPanel } from '../../../../shared/ui'
import { useVocabularyContextPlay } from '../model/useVocabularyContextPlay'
import './VocabularyContextPlay.css'

export function VocabularyContextPlay() {
  const {
    answerSecondsLeft,
    currentQuestion,
    finishSttStep,
    phase,
    remainingCount,
    selectOption,
    selectedOptionId,
    startGame,
    sttSecondsLeft,
  } = useVocabularyContextPlay()

  return (
    <GameShell
      activeGameId="vocabulary-context"
      areaId="language"
      isAreaComplete={phase === 'done'}
      remainingCount={remainingCount}
      title="어휘 문맥 이해"
    >
      {phase === 'intro' ? (
        <div className="language-intro">
          <span>언어 인지</span>
          <h2>어휘 문맥 이해</h2>
          <p>문장을 읽고 빈칸이나 질문에 알맞은 답을 골라주세요.</p>
          <button className="dark-start-button" onClick={startGame} type="button">
            시작하기
          </button>
        </div>
      ) : null}

      {phase === 'question' && currentQuestion ? (
        <div className="language-question-panel">
          <span>언어 인지</span>
          <h2>{currentQuestion.question}</h2>
          <div className="language-timer">남은 시간 {answerSecondsLeft}</div>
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

      {phase === 'stt' ? (
        <div className="language-question-panel">
          <span>언어 인지</span>
          <h2>생각을 말해볼까요?</h2>
          <div className="language-passage">
            {sttSecondsLeft > 0 ? `음성을 듣는 중이에요... ${sttSecondsLeft}` : '생각을 저장했어요.'}
          </div>
          <button className="dark-start-button" onClick={finishSttStep} type="button">
            다음으로
          </button>
        </div>
      ) : null}

      {phase === 'done' ? (
        <div className="language-intro">
          <span>언어 인지</span>
          <h2>완료했어요!</h2>
          <p>어휘 문맥 이해 게임이 끝났어요.</p>
          <ResultPanel score={1} total={1} onRetry={startGame} />
        </div>
      ) : null}
    </GameShell>
  )
}
