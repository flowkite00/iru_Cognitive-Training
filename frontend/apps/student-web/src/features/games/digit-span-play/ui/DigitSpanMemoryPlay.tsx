import { GameShell, ResultPanel } from '../../../../shared/ui'
import { useDigitSpanMemoryPlay } from '../model/useDigitSpanMemoryPlay'
import './DigitSpanMemoryPlay.css'

export function DigitSpanMemoryPlay() {
  const {
    currentProblem,
    enteredDigits,
    expectedDigits,
    handleDigitPress,
    inputLocked,
    isSpeaking,
    mode,
    outcome,
    pressedDigit,
    remainingCount,
    startGame,
    stage,
    transitionRemainingSeconds,
  } = useDigitSpanMemoryPlay()
  const isComplete = stage === 'finished'

  return (
    <GameShell
      activeGameId="digit-span"
      areaId="memory"
      isAreaComplete={isComplete}
      remainingCount={remainingCount}
      title="숫자 따라 말하기"
    >
      {stage === 'intro' ? (
        <div className="memory-intro digit-intro">
          <span>기억력</span>
          <h2>숫자 따라 말하기</h2>
          <p>들려주는 숫자를 기억했다가 순서에 맞게 눌러주세요.</p>
          <button className="dark-start-button" onClick={startGame} type="button">
            시작하기
          </button>
        </div>
      ) : null}

      {stage === 'transition' ? (
        <div className="digit-board">
          <div className="digit-status">
            이번에는 거꾸로 눌러요. {transitionRemainingSeconds}
          </div>
        </div>
      ) : null}

      {stage === 'playing' ? (
        <div className="digit-board">
          <div className="digit-status">
            {isSpeaking
              ? '숫자를 듣고 기억해 주세요'
              : mode === 'forward'
                ? '들은 순서대로 눌러주세요'
                : '들은 숫자를 거꾸로 눌러주세요'}
          </div>
          <div className="digit-listen-pulse">{isSpeaking ? '듣기' : currentProblem.sequence.length}</div>
          <div className="digit-slots">
            {expectedDigits.map((_, slotIndex) => (
              <span className={enteredDigits[slotIndex] !== undefined ? 'filled' : ''} key={slotIndex}>
                {enteredDigits[slotIndex] ?? ''}
              </span>
            ))}
          </div>
          <div className="keypad digit-keypad">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
              <button
                className={pressedDigit === digit ? 'pressed' : ''}
                disabled={inputLocked}
                key={digit}
                onClick={() => handleDigitPress(digit)}
                type="button"
              >
                {digit}
              </button>
            ))}
          </div>
          {outcome ? (
            <ResultPanel score={outcome === 'success' ? 1 : 0} total={1} onRetry={startGame} />
          ) : null}
        </div>
      ) : null}
    </GameShell>
  )
}
