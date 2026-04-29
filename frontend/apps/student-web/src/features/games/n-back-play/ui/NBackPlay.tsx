import { GameShell, ResultPanel } from '../../../../shared/ui'
import { useNBackPlay } from '../model/useNBackPlay'
import './NBackPlay.css'

export function NBackPlay() {
  const {
    currentSnack,
    hasSubmittedResponse,
    introSnackImages,
    phase,
    recordResponse,
    remainingCount,
    score,
    startGame,
    storeImage,
    totalCount,
  } = useNBackPlay()

  return (
    <GameShell
      activeGameId="n-back"
      areaId="memory"
      isAreaComplete={phase === 'finished'}
      remainingCount={remainingCount}
      title="N-Back"
    >
      {phase === 'intro' ? (
        <div className="memory-intro">
          <span>기억력</span>
          <h2>N-Back</h2>
          <p>간식을 보고 바로 전 간식과 같다고 생각되면 눌러주세요.</p>
          <div className="snack-preview-row">
            {introSnackImages.map((snack, snackIndex) => (
              <div className="snack-preview" key={`${snack}-${snackIndex}`}>
                <img alt="" src={snack} />
              </div>
            ))}
          </div>
          <div className="memory-hint-list">
            <p>간식이 나타나는 동안만 답할 수 있어요.</p>
            <p>같지 않으면 기다리면 다음 간식으로 넘어가요.</p>
          </div>
          <button className="dark-start-button" onClick={startGame} type="button">
            시작하기
          </button>
        </div>
      ) : null}

      {phase === 'show' || phase === 'blank' ? (
        <div className="nback-store" style={{ backgroundImage: `url(${storeImage})` }}>
          <div className="nback-instruction">
            {hasSubmittedResponse ? '입력했어요' : '이전 간식과 같으면 눌러주세요'}
          </div>
          {phase === 'show' && currentSnack ? (
            <button className="snack-button" onClick={recordResponse} type="button">
              <img alt="snack" src={currentSnack} />
            </button>
          ) : (
            <div className="blank-card" />
          )}
        </div>
      ) : null}

      {phase === 'finished' ? (
        <div className="memory-intro">
          <span>기억력</span>
          <h2>완료했어요!</h2>
          <p>N-Back 게임이 끝났어요.</p>
          <ResultPanel score={score} total={totalCount} onRetry={startGame} />
        </div>
      ) : null}
    </GameShell>
  )
}
