import { GameShell } from '../../../../shared/ui'
import {
  type ShadowMatchLevel,
  type ShadowMatchOptionId,
} from '../model/types'
import { useShadowMatchPlay } from '../model/useShadowMatchPlay'
import './ShadowMatchPlay.css'

const TEXT = {
  area: '주의력',
  title: '그림자 맞추기',
  introDescription: '문제를 보고 같은 모양의 그림자를 골라주세요.',
  start: '시작하기',
  doneTitle: '끝났어요!',
  doneDescription: '모든 그림자 문제를 풀어보았어요.',
  restart: '다시하기',
} as const

export function ShadowMatchPlay() {
  const {
    currentLevel,
    currentProblemNumber,
    handleOptionPress,
    phase,
    remainingCount,
    restart,
    selectedOptionId,
    startGame,
    totalProblemCount,
  } = useShadowMatchPlay()

  return (
    <GameShell activeGameId="shadow-match" areaId="attention" isAreaComplete={phase === 'done'} remainingCount={remainingCount} title={TEXT.title}>
      {phase === 'intro' ? (
        <ShadowIntro currentLevel={currentLevel} onStart={startGame} />
      ) : null}

      {phase === 'playing' ? (
        <ShadowPlaying
          currentLevel={currentLevel}
          currentProblemNumber={currentProblemNumber}
          onOptionPress={handleOptionPress}
          selectedOptionId={selectedOptionId}
          totalProblemCount={totalProblemCount}
        />
      ) : null}

      {phase === 'done' ? (
        <div className="shadow-intro">
          <div className="shadow-intro-content">
            <span>{TEXT.area}</span>
            <h2>{TEXT.doneTitle}</h2>
            <p>{TEXT.doneDescription}</p>
            <button className="dark-start-button" onClick={restart} type="button">
              {TEXT.restart}
            </button>
          </div>
        </div>
      ) : null}
    </GameShell>
  )
}

function ShadowIntro({ currentLevel, onStart }: { currentLevel: ShadowMatchLevel; onStart: () => void }) {
  const showSideHelper = currentLevel.helperImage && currentLevel.helperImagePosition === 'side'

  return (
    <div className="shadow-intro">
      <div className="shadow-intro-content">
        <span>{TEXT.area}</span>
        <h2>{TEXT.title}</h2>
        <p>{TEXT.introDescription}</p>

        <div className="shadow-intro-preview">
          {showSideHelper ? (
            <div className="shadow-side-preview-row">
              <img alt="" className="shadow-side-problem-preview" src={currentLevel.problemImage} />
              <img alt="" className="shadow-side-helper-preview" src={currentLevel.helperImage} />
            </div>
          ) : (
            <img alt="" className="shadow-problem-preview" src={currentLevel.problemImage} />
          )}
        </div>

        <button className="dark-start-button" onClick={onStart} type="button">
          {TEXT.start}
        </button>
      </div>
    </div>
  )
}

function ShadowPlaying({
  currentLevel,
  currentProblemNumber,
  onOptionPress,
  selectedOptionId,
  totalProblemCount,
}: {
  currentLevel: ShadowMatchLevel
  currentProblemNumber: number
  onOptionPress: (optionId: ShadowMatchOptionId) => void
  selectedOptionId: ShadowMatchOptionId | null
  totalProblemCount: number
}) {
  const showSideHelper = currentLevel.helperImage && currentLevel.helperImagePosition === 'side'

  return (
    <div className="shadow-play">
      <p className="shadow-progress">
        문제 {currentProblemNumber} / {totalProblemCount}
      </p>
      <p className="shadow-guide">{currentLevel.guideText}</p>

      <div className="shadow-problem-card">
        {showSideHelper ? (
          <div className="shadow-side-problem-row">
            <div className="shadow-side-panel">
              <img alt="" className="shadow-side-problem" src={currentLevel.problemImage} />
            </div>
            <div className="shadow-side-panel">
              <img alt="" className="shadow-side-helper" src={currentLevel.helperImage} />
            </div>
          </div>
        ) : (
          <>
            {currentLevel.helperImage ? <img alt="" className="shadow-helper" src={currentLevel.helperImage} /> : null}
            <img alt="" className="shadow-problem" src={currentLevel.problemImage} />
          </>
        )}
      </div>

      <div className="shadow-option-row">
        {currentLevel.options.map((option) => {
          const isSelected = option.id === selectedOptionId

          return (
            <button
              className={`shadow-option-card ${isSelected ? 'is-selected' : ''}`}
              key={option.id}
              onClick={() => onOptionPress(option.id)}
              type="button"
            >
              <span className="shadow-option-image-wrap">
                <img alt="" className="shadow-option-image" src={option.image} />
              </span>
              <span className={`shadow-option-label ${isSelected ? 'is-selected' : ''}`}>{option.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
