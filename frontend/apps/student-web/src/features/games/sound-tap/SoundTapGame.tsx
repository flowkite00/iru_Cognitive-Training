import { useEffect, useMemo, useRef, useState } from 'react'

import { attentionAssets } from '../../../assets'
import { GameShell } from '../../../shared/ui'
import './SoundTapGame.css'

type SoundTapPhase = 'intro' | 'waiting' | 'signal' | 'transition' | 'done'
type SoundTapTrial = {
  order: number
  go: boolean
  jitterMs: number
}
type SoundTapTrialResult = {
  order: number
  go: boolean
  correct: boolean
  reactionTimeMs: number | null
  errorType: 'none' | 'premature' | 'omission' | 'false_alarm'
}
type TargetPosition = {
  left: `${number}%`
  top: `${number}%`
}

const TRANSITION_MS = 450
const TARGET_POSITION_MIN = 12
const TARGET_POSITION_MAX = 68
const DEFAULT_CONFIG = {
  problemCount: 50,
  goRate: 80,
  minJitterMs: 1000,
  maxJitterMs: 4500,
  responseTimeMs: 700,
} as const

const TEXT = {
  area: '\uC8FC\uC758\uB825',
  title: '\uC18C\uB9AC \uBC18\uC751 \uB180\uC774',
  description:
    '\uBAA9\uD45C \uC18C\uB9AC\uAC00 \uB098\uC624\uBA74 \uBE68\uB9AC \uB204\uB974\uACE0, \uBA48\uCDA4 \uC18C\uB9AC\uAC00 \uB098\uC624\uBA74 \uB204\uB974\uC9C0 \uB9D0\uACE0 \uAE30\uB2E4\uB824\uC694.',
  start: '\uC2DC\uC791\uD558\uAE30',
  waiting: '\uC18C\uB9AC\uB97C \uAE30\uB2E4\uB824\uC694',
  target: '\uBAA9\uD45C',
  nonTarget: '\uBA48\uCDA4',
  tapNow: '\uC9C0\uAE08 \uD0ED!',
  hold: '\uAE30\uB2E4\uB824\uC694',
  doneTitle: '\uB05D\uB0AC\uC5B4\uC694!',
  doneDescription: '\uC18C\uB9AC \uBC18\uC751 \uB180\uC774\uB97C \uBAA8\uB450 \uB9C8\uCCE4\uC5B4\uC694.',
  restart: '\uB2E4\uC2DC\uD558\uAE30',
  correctCount: '\uC815\uB2F5 \uBB38\uC81C',
  meanRt: '\uD3C9\uADE0 \uBC18\uC751',
  omission: '\uB193\uCE5C \uC18C\uB9AC',
  early: '\uBE60\uB978 \uD130\uCE58',
  falseAlarm: '\uC798\uBABB \uD130\uCE58',
} as const

export function SoundTapGame() {
  const [phase, setPhase] = useState<SoundTapPhase>('intro')
  const [trials, setTrials] = useState<SoundTapTrial[]>(() => createSoundTapTrials())
  const [currentIndex, setCurrentIndex] = useState(0)
  const [targetPosition, setTargetPosition] = useState<TargetPosition>(() => createTargetPosition())
  const [results, setResults] = useState<SoundTapTrialResult[]>([])
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const signalStartedAtRef = useRef<number | null>(null)
  const hasRespondedRef = useRef(false)

  const currentTrial = trials[currentIndex] ?? null
  const remainingCount = phase === 'done' ? 0 : Math.max(trials.length - currentIndex, 0)
  const isGoSignal = currentTrial?.go ?? true

  const clearScheduledStep = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }

  const appendResult = (result: SoundTapTrialResult) => {
    setResults((prevResults) => [...prevResults, result])
  }

  const moveToNextTrial = () => {
    setCurrentIndex((prevIndex) => {
      const nextIndex = prevIndex + 1

      if (nextIndex >= trials.length) {
        setPhase('done')
        return prevIndex
      }

      setTargetPosition(createTargetPosition())
      setPhase('waiting')
      return nextIndex
    })
  }

  const completeTrial = (result: SoundTapTrialResult) => {
    if (hasRespondedRef.current) return

    hasRespondedRef.current = true
    appendResult(result)
    clearScheduledStep()
    setPhase('transition')
  }

  const startGame = () => {
    clearScheduledStep()
    setTrials(createSoundTapTrials())
    setCurrentIndex(0)
    setResults([])
    setTargetPosition(createTargetPosition())
    hasRespondedRef.current = false
    signalStartedAtRef.current = null
    setPhase('waiting')
  }

  const handleTap = () => {
    if (!currentTrial || phase === 'intro' || phase === 'done' || phase === 'transition') return

    if (phase === 'waiting') {
      completeTrial({
        order: currentTrial.order,
        go: currentTrial.go,
        correct: false,
        reactionTimeMs: null,
        errorType: 'premature',
      })
      return
    }

    const reactionTimeMs =
      signalStartedAtRef.current === null ? null : Math.max(0, Math.round(performance.now() - signalStartedAtRef.current))

    completeTrial({
      order: currentTrial.order,
      go: currentTrial.go,
      correct: currentTrial.go,
      reactionTimeMs,
      errorType: currentTrial.go ? 'none' : 'false_alarm',
    })
  }

  useEffect(() => {
    clearScheduledStep()

    if (!currentTrial) {
      if (phase !== 'intro') setPhase('done')
      return clearScheduledStep
    }

    if (phase === 'waiting') {
      hasRespondedRef.current = false
      signalStartedAtRef.current = null
      timeoutRef.current = setTimeout(() => {
        signalStartedAtRef.current = performance.now()
        playSignal(currentTrial.go)
        setPhase('signal')
      }, currentTrial.jitterMs)
    }

    if (phase === 'signal') {
      timeoutRef.current = setTimeout(() => {
        completeTrial({
          order: currentTrial.order,
          go: currentTrial.go,
          correct: !currentTrial.go,
          reactionTimeMs: null,
          errorType: currentTrial.go ? 'omission' : 'none',
        })
      }, DEFAULT_CONFIG.responseTimeMs)
    }

    if (phase === 'transition') {
      timeoutRef.current = setTimeout(moveToNextTrial, TRANSITION_MS)
    }

    return clearScheduledStep
  }, [currentTrial, phase])

  const summary = useMemo(() => createSummary(results), [results])
  const showTarget = phase === 'signal'
  const showWaitingDot = phase === 'waiting' || phase === 'transition'
  const signalImage = isGoSignal ? attentionAssets.soundTap.target : attentionAssets.soundTap.nonTarget

  return (
    <GameShell activeGameId="sound-tap" areaId="attention" isAreaComplete={phase === 'done'} remainingCount={remainingCount} title={TEXT.title}>
      {phase === 'intro' ? (
        <div className="attention-intro">
          <span>{TEXT.area}</span>
          <h2>{TEXT.title}</h2>
          <p>{TEXT.description}</p>
          <div className="sound-demo-row">
            <img alt={TEXT.target} className="sound-demo-image" src={attentionAssets.soundTap.target} />
            <img alt={TEXT.nonTarget} className="sound-demo-image" src={attentionAssets.soundTap.nonTarget} />
          </div>
          <button className="dark-start-button" onClick={startGame} type="button">
            {TEXT.start}
          </button>
        </div>
      ) : null}

      {phase === 'waiting' || phase === 'signal' || phase === 'transition' ? (
        <button className="sound-play-field" onClick={handleTap} type="button">
          <span className="sound-guide">{phase === 'signal' ? (isGoSignal ? TEXT.tapNow : TEXT.hold) : TEXT.waiting}</span>
          {showWaitingDot ? <span className="ready-dot" /> : null}
          {showTarget && currentTrial ? (
            <img alt="" className="signal-image" src={signalImage} style={targetPosition} />
          ) : null}
          <span className="response-guide">
            \uC751\uB2F5 \uC2DC\uAC04 {DEFAULT_CONFIG.responseTimeMs}ms
          </span>
        </button>
      ) : null}

      {phase === 'done' ? (
        <div className="attention-intro">
          <span>{TEXT.area}</span>
          <h2>{TEXT.doneTitle}</h2>
          <p>{TEXT.doneDescription}</p>
          <div className="summary-grid">
            <SummaryItem label={TEXT.correctCount} value={`${summary.correctCount}`} />
            <SummaryItem label={TEXT.meanRt} value={summary.meanReactionTimeMs ? `${summary.meanReactionTimeMs}ms` : '-'} />
            <SummaryItem label={TEXT.omission} value={`${summary.omissionCount}`} />
            <SummaryItem label={TEXT.early} value={`${summary.prematureCount}`} />
            <SummaryItem label={TEXT.falseAlarm} value={`${summary.falseAlarmCount}`} />
          </div>
          <button className="dark-start-button" onClick={startGame} type="button">
            {TEXT.restart}
          </button>
        </div>
      ) : null}
    </GameShell>
  )
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="summary-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function createSummary(results: SoundTapTrialResult[]) {
  const goHitResults = results.filter((result) => result.go && result.reactionTimeMs !== null && result.correct)
  const meanReactionTimeMs =
    goHitResults.length > 0
      ? Math.round(goHitResults.reduce((sum, result) => sum + (result.reactionTimeMs ?? 0), 0) / goHitResults.length)
      : null

  return {
    correctCount: results.filter((result) => result.correct).length,
    omissionCount: results.filter((result) => result.errorType === 'omission').length,
    prematureCount: results.filter((result) => result.errorType === 'premature').length,
    falseAlarmCount: results.filter((result) => result.errorType === 'false_alarm').length,
    meanReactionTimeMs,
  }
}

function createSoundTapTrials(): SoundTapTrial[] {
  const goCount = Math.round(DEFAULT_CONFIG.problemCount * (DEFAULT_CONFIG.goRate / 100))
  const goSignals = shuffle([
    ...Array.from({ length: goCount }, () => true),
    ...Array.from({ length: DEFAULT_CONFIG.problemCount - goCount }, () => false),
  ])

  return goSignals.map((go, order) => ({
    order,
    go,
    jitterMs: randomInt(DEFAULT_CONFIG.minJitterMs, DEFAULT_CONFIG.maxJitterMs),
  }))
}

function createTargetPosition(): TargetPosition {
  return {
    left: randomPercent(),
    top: randomPercent(),
  }
}

function randomPercent() {
  return `${randomInt(TARGET_POSITION_MIN, TARGET_POSITION_MAX)}%` as const
}

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function shuffle<T>(items: T[]) {
  const nextItems = [...items]

  for (let index = nextItems.length - 1; index > 0; index -= 1) {
    const targetIndex = randomInt(0, index)
    ;[nextItems[index], nextItems[targetIndex]] = [nextItems[targetIndex], nextItems[index]]
  }

  return nextItems
}

function playSignal(go: boolean) {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext
  if (!AudioContextConstructor) return

  const audioContext = new AudioContextConstructor()
  const oscillator = audioContext.createOscillator()
  const gain = audioContext.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.value = go ? 880 : 260
  gain.gain.value = 0.08
  oscillator.connect(gain)
  gain.connect(audioContext.destination)
  oscillator.start()
  oscillator.stop(audioContext.currentTime + 0.18)
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext
  }
}
