import { useEffect, useMemo, useRef, useState } from 'react'

import { attentionAssets } from '../../../assets'
import { GameShell } from '../../../shared/ui'
import './GoNoGoGame.css'

type GoNoGoStimulusType = 'GO' | 'NOGO'
type GoNoGoPhase = 'intro' | 'fixation' | 'stimulus' | 'feedback' | 'done'
type FeedbackTone = 'correct' | 'wrong' | null
type GoNoGoTrial = {
  order: number
  stimulusType: GoNoGoStimulusType
}

const FIXATION_MS = 500
const STIMULUS_MS = 900
const FEEDBACK_MS = 350

const TRIALS: GoNoGoTrial[] = [
  { order: 0, stimulusType: 'GO' },
  { order: 1, stimulusType: 'GO' },
  { order: 2, stimulusType: 'NOGO' },
  { order: 3, stimulusType: 'GO' },
  { order: 4, stimulusType: 'NOGO' },
  { order: 5, stimulusType: 'GO' },
]

const TEXT = {
  area: '\uC8FC\uC758\uB825',
  title: 'GO & NO GO',
  description:
    'GO\uAC00 \uB098\uC624\uBA74 \uBE68\uAC04 \uD48D\uC120\uC744 \uB204\uB974\uACE0, NO GO\uAC00 \uB098\uC624\uBA74 \uD30C\uB780 \uD48D\uC120\uC744 \uBCF4\uACE0 \uAE30\uB2E4\uB824\uC694.',
  start: '\uC2DC\uC791\uD558\uAE30',
  fixationGuide: '\uAC00\uC6B4\uB370\uB97C \uC798 \uBCF4\uACE0 \uC900\uBE44\uD574\uC694.',
  goGuide: '\uBE68\uAC04 \uD48D\uC120\uC774 \uB098\uC654\uC5B4\uC694! \uD48D\uC120\uC744 \uB20C\uB7EC\uC694.',
  noGoGuide:
    '\uD30C\uB780 \uD48D\uC120\uC774 \uB098\uC654\uC5B4\uC694. \uB204\uB974\uC9C0 \uB9D0\uACE0 \uAE30\uB2E4\uB824\uC694.',
  correct: '\uCC38 \uC798\uD588\uC5B4\uC694!',
  retry: '\uD55C \uBC88 \uB354 \uD574\uBD10\uC694!',
  doneTitle: '\uB05D\uB0AC\uC5B4\uC694!',
  doneDescription: 'GO / NO GO \uB180\uC774\uB97C \uBAA8\uB450 \uB9C8\uCCE4\uC5B4\uC694.',
  restart: '\uB2E4\uC2DC\uD558\uAE30',
} as const

const FEEDBACK_MESSAGE = {
  goSuccess: '\uC88B\uC544\uC694! GO\uB97C \uC798 \uB20C\uB800\uC5B4\uC694.',
  noGoFail: '\uC774\uBC88\uC5D0\uB294 NO GO\uB77C\uC11C \uAE30\uB2E4\uB824\uC57C \uD588\uC5B4\uC694.',
  goFail: 'GO\uAC00 \uB098\uC624\uBA74 \uD654\uBA74\uC744 \uB20C\uB7EC\uC57C \uD574\uC694.',
  noGoSuccess: '\uC88B\uC544\uC694! \uC798 \uCC38\uACE0 \uAE30\uB2E4\uB838\uC5B4\uC694.',
} as const

export function GoNoGoGame() {
  const [phase, setPhase] = useState<GoNoGoPhase>('intro')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [feedbackTone, setFeedbackTone] = useState<FeedbackTone>(null)
  const [feedbackText, setFeedbackText] = useState('')
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const currentTrial = TRIALS[currentIndex] ?? null
  const remainingCount = phase === 'done' ? 0 : Math.max(TRIALS.length - currentIndex, 0)
  const isGoTrial = currentTrial?.stimulusType === 'GO'
  const balloonImage = isGoTrial ? attentionAssets.goNoGo.redBalloon : attentionAssets.goNoGo.blueBalloon

  const clearScheduledStep = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }

  const showFeedback = (tone: FeedbackTone, text: string) => {
    clearScheduledStep()
    setFeedbackTone(tone)
    setFeedbackText(text)
    setPhase('feedback')
  }

  const moveToNextTrial = () => {
    setCurrentIndex((prevIndex) => {
      const nextIndex = prevIndex + 1

      if (nextIndex >= TRIALS.length) {
        setPhase('done')
        return prevIndex
      }

      setPhase('fixation')
      return nextIndex
    })
  }

  const startGame = () => {
    clearScheduledStep()
    setCurrentIndex(0)
    setFeedbackTone(null)
    setFeedbackText('')
    setPhase('fixation')
  }

  const handleStimulusPress = () => {
    if (phase !== 'stimulus' || !currentTrial) return

    if (currentTrial.stimulusType === 'GO') {
      showFeedback('correct', FEEDBACK_MESSAGE.goSuccess)
      return
    }

    showFeedback('wrong', FEEDBACK_MESSAGE.noGoFail)
  }

  useEffect(() => {
    clearScheduledStep()

    if (phase === 'fixation') {
      timeoutRef.current = setTimeout(() => {
        setFeedbackTone(null)
        setFeedbackText('')
        setPhase('stimulus')
      }, FIXATION_MS)
    }

    if (phase === 'stimulus') {
      timeoutRef.current = setTimeout(() => {
        if (!currentTrial) {
          setPhase('done')
          return
        }

        if (currentTrial.stimulusType === 'GO') {
          showFeedback('wrong', FEEDBACK_MESSAGE.goFail)
          return
        }

        showFeedback('correct', FEEDBACK_MESSAGE.noGoSuccess)
      }, STIMULUS_MS)
    }

    if (phase === 'feedback') {
      timeoutRef.current = setTimeout(moveToNextTrial, FEEDBACK_MS)
    }

    return clearScheduledStep
  }, [currentTrial, phase])

  const stimulusAlt = useMemo(() => currentTrial?.stimulusType ?? '', [currentTrial])

  return (
    <GameShell activeGameId="go-no-go" areaId="attention" isAreaComplete={phase === 'done'} remainingCount={remainingCount} title={TEXT.title}>
      {phase === 'intro' ? (
        <div className="attention-intro">
          <span>{TEXT.area}</span>
          <h2>{TEXT.title}</h2>
          <p>{TEXT.description}</p>
          <div className="balloon-preview-row">
            <img alt="GO" src={attentionAssets.goNoGo.redBalloon} />
            <img alt="NO GO" src={attentionAssets.goNoGo.blueBalloon} />
          </div>
          <button className="dark-start-button" onClick={startGame} type="button">
            {TEXT.start}
          </button>
        </div>
      ) : null}

      {phase === 'fixation' ? (
        <div className="attention-center">
          <strong className="fixation-mark">+</strong>
          <p>{TEXT.fixationGuide}</p>
        </div>
      ) : null}

      {phase === 'stimulus' && currentTrial ? (
        <div className="attention-center">
          <button className="balloon-button" onClick={handleStimulusPress} type="button">
            <img alt={stimulusAlt} src={balloonImage} />
          </button>
          <p>{isGoTrial ? TEXT.goGuide : TEXT.noGoGuide}</p>
        </div>
      ) : null}

      {phase === 'feedback' ? (
        <div className="attention-center">
          <div className={`feedback-badge ${feedbackTone === 'correct' ? 'correct' : 'wrong'}`}>
            {feedbackTone === 'correct' ? TEXT.correct : TEXT.retry}
          </div>
          <p>{feedbackText}</p>
        </div>
      ) : null}

      {phase === 'done' ? (
        <div className="attention-intro">
          <span>{TEXT.area}</span>
          <h2>{TEXT.doneTitle}</h2>
          <p>{TEXT.doneDescription}</p>
          <button className="dark-start-button" onClick={startGame} type="button">
            {TEXT.restart}
          </button>
        </div>
      ) : null}
    </GameShell>
  )
}
