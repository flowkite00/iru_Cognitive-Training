import { useMemo, useState } from 'react'

import { attentionAssets } from '../../../assets'
import { GameShell } from '../../../shared/ui'
import './ShadowMatchGame.css'

type ShadowMatchOptionId = 'A' | 'B' | 'C' | 'D'
type ShadowMatchPhase = 'intro' | 'playing' | 'done'
type ShadowMatchLevel = {
  id: string
  guideText: string
  helperImage?: string
  helperImagePosition?: 'top' | 'side'
  problemImage: string
  options: readonly {
    id: ShadowMatchOptionId
    image: string
    label: string
  }[]
}

const TEXT = {
  area: '\uC8FC\uC758\uB825',
  title: '\uADF8\uB9BC\uC790 \uB9DE\uCD94\uAE30',
  introDescription:
    '\uBB38\uC81C\uB97C \uBCF4\uACE0 \uAC19\uC740 \uBAA8\uC591\uC758 \uADF8\uB9BC\uC790\uB97C \uACE8\uB77C\uC8FC\uC138\uC694.',
  start: '\uC2DC\uC791\uD558\uAE30',
  doneTitle: '\uB05D\uB0AC\uC5B4\uC694!',
  doneDescription:
    '\uBAA8\uB4E0 \uADF8\uB9BC\uC790 \uBB38\uC81C\uB97C \uD480\uC5B4\uBCF4\uC558\uC5B4\uC694.',
  restart: '\uB2E4\uC2DC\uD558\uAE30',
} as const

export function ShadowMatchGame() {
  const sequence = useMemo<readonly ShadowMatchLevel[]>(() => attentionAssets.shadowMatch, [])
  const totalProblemCount = sequence.length
  const [phase, setPhase] = useState<ShadowMatchPhase>('intro')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [selectedOptionId, setSelectedOptionId] = useState<ShadowMatchOptionId | null>(null)

  const currentLevel = sequence[currentIndex] ?? sequence[0]
  const remainingCount = phase === 'done' ? 0 : totalProblemCount - currentIndex

  const startGame = () => {
    setCurrentIndex(0)
    setSelectedOptionId(null)
    setPhase('playing')
  }

  const restart = () => {
    setCurrentIndex(0)
    setSelectedOptionId(null)
    setPhase('intro')
  }

  const handleOptionPress = (optionId: ShadowMatchOptionId) => {
    if (phase !== 'playing') return

    setSelectedOptionId(optionId)

    if (currentIndex >= totalProblemCount - 1) {
      setPhase('done')
      setSelectedOptionId(null)
      return
    }

    setCurrentIndex((current) => current + 1)
    setSelectedOptionId(null)
  }

  return (
    <GameShell activeGameId="shadow-match" areaId="attention" isAreaComplete={phase === 'done'} remainingCount={remainingCount} title={TEXT.title}>
      {phase === 'intro' ? (
        <ShadowIntro currentLevel={currentLevel} onStart={startGame} />
      ) : null}

      {phase === 'playing' ? (
        <ShadowPlaying
          currentLevel={currentLevel}
          currentProblemNumber={currentIndex + 1}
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
