import { memoryAssets } from '../../../../assets'
import { GameShell, ResultPanel } from '../../../../shared/ui'
import { useStarPositionMemoryPlay } from '../model/useStarPositionMemoryPlay'
import './StarPositionMemoryPlay.css'

export function StarPositionMemoryPlay() {
  const {
    handleSlotPress,
    highlightedSlotIndex,
    outcome,
    phase,
    remainingCount,
    round,
    selectedSlotIndices,
    slotIndices,
    startGame,
    visibleCue,
  } = useStarPositionMemoryPlay()
  const score = outcome === 'success' ? 1 : 0
  const starImage = memoryAssets.starPosition.stars[round.starIndex % memoryAssets.starPosition.stars.length]

  return (
    <GameShell
      activeGameId="star-position"
      areaId="memory"
      isAreaComplete={phase === 'finished'}
      remainingCount={remainingCount}
      title="별 위치 기억"
    >
      {phase === 'intro' ? (
        <div className="memory-intro star-intro">
          <span>기억력</span>
          <h2>별 위치 기억하기</h2>
          <p>별이 나타난 위치와 순서를 기억했다가 같은 순서로 눌러주세요.</p>
          <div className="star-demo-row">
            {[0, 1, 2].map((slotIndex) => (
              <div className="star-demo-slot" key={slotIndex}>
                {slotIndex === 1 ? <img alt="" src={starImage} /> : null}
              </div>
            ))}
          </div>
          <button className="dark-start-button" onClick={startGame} type="button">
            시작하기
          </button>
        </div>
      ) : null}

      {phase !== 'intro' ? (
        <div className="star-board">
          {phase !== 'finished' ? (
            <p>{phase === 'memorize' ? '별의 위치를 기억해 주세요' : '기억한 순서대로 눌러주세요'}</p>
          ) : null}
          <div className="star-slot-row">
            {slotIndices.map((slotIndex) => {
              const isVisibleCue = visibleCue?.slotIndex === slotIndex
              const isSelected = selectedSlotIndices.includes(slotIndex)
              const isHighlighted = highlightedSlotIndex === slotIndex

              return (
                <button
                  className={`${isVisibleCue ? 'on' : ''} ${isSelected ? 'selected' : ''} ${isHighlighted ? 'highlighted' : ''}`}
                  key={slotIndex}
                  onClick={() => handleSlotPress(slotIndex)}
                  type="button"
                >
                  {isVisibleCue || isSelected ? <img alt="" src={starImage} /> : null}
                </button>
              )
            })}
          </div>
          {outcome ? (
            <ResultPanel score={score} total={1} onRetry={startGame} />
          ) : null}
        </div>
      ) : null}
    </GameShell>
  )
}
