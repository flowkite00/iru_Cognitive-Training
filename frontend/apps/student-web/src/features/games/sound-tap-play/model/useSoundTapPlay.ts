import { useEffect, useMemo, useRef, useState } from 'react'

import {
  getPayloadLevels,
  optionalNumber,
  requireArray,
  requireBoolean,
  requirePositiveNumber,
  requireRecord,
} from '../../../session-flow/model/backendPayload'
import {
  getBackendTrainingGameLevels,
  saveAssignedTrainingGameResults,
} from '../../../session-flow/model/store'
import type { GameProblemResult } from '../../../../shared/api/trainingSession'
import type { SoundTapPhase, SoundTapTargetPosition, SoundTapTrial, SoundTapTrialResult } from './types'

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

export function useSoundTapPlay() {
  const session = useMemo(() => readSoundTapSession(), [])
  const [phase, setPhase] = useState<SoundTapPhase>('intro')
  const [trials, setTrials] = useState<SoundTapTrial[]>(session.trials)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [targetPosition, setTargetPosition] = useState<SoundTapTargetPosition>(() => createTargetPosition())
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

  const completeTrial = (result: SoundTapTrialResult) => {
    if (hasRespondedRef.current) return

    hasRespondedRef.current = true
    setResults((prevResults) => [...prevResults, result])
    clearScheduledStep()
    setPhase('transition')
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

  const startGame = () => {
    clearScheduledStep()
    setTrials(session.trials)
    setCurrentIndex(0)
    setResults([])
    saveAssignedTrainingGameResults('attention', [])
    setTargetPosition(createTargetPosition())
    hasRespondedRef.current = false
    signalStartedAtRef.current = null
    setPhase('waiting')
  }

  const handleTap = () => {
    if (!currentTrial || phase === 'intro' || phase === 'done' || phase === 'transition') return

    if (phase === 'waiting') {
      completeTrial({
        difficultyLevel: currentTrial.difficultyLevel,
        order: currentTrial.order,
        go: currentTrial.go,
        correct: false,
        reactionTimeMs: null,
        responseTimeMs: currentTrial.responseTimeMs,
        errorType: 'premature',
      })
      return
    }

    const reactionTimeMs =
      signalStartedAtRef.current === null ? null : Math.max(0, Math.round(performance.now() - signalStartedAtRef.current))

    completeTrial({
      difficultyLevel: currentTrial.difficultyLevel,
      order: currentTrial.order,
      go: currentTrial.go,
      correct: currentTrial.go,
      reactionTimeMs,
      responseTimeMs: currentTrial.responseTimeMs,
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
          difficultyLevel: currentTrial.difficultyLevel,
          order: currentTrial.order,
          go: currentTrial.go,
          correct: !currentTrial.go,
          reactionTimeMs: null,
          responseTimeMs: currentTrial.responseTimeMs,
          errorType: currentTrial.go ? 'omission' : 'none',
        })
      }, currentTrial.responseTimeMs)
    }

    if (phase === 'transition') {
      timeoutRef.current = setTimeout(moveToNextTrial, TRANSITION_MS)
    }

    return clearScheduledStep
  }, [currentTrial, phase])

  useEffect(() => {
    if (phase === 'done') {
      saveAssignedTrainingGameResults(
        'attention',
        results.map((result, index) => toSoundTapProblemResult(result, index)),
      )
    }
  }, [phase, results])

  return {
    currentTrial,
    handleTap,
    isGoSignal,
    phase,
    remainingCount,
    responseTimeMs: currentTrial?.responseTimeMs ?? session.responseTimeMs,
    startGame,
    summary: createSummary(results),
    targetPosition,
  }
}

function readSoundTapSession() {
  try {
    const payloadLevels = getPayloadLevels(getBackendTrainingGameLevels('attention'), 'TAP_ON_SOUND')
    const backendTrials = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
      const context = `TAP_ON_SOUND.levels[${levelIndex}].payload`
      const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel
      const responseTimeMs = requirePositiveNumber(payload, 'responseTimeMs', context)
      const questions = requireArray(payload.questions, `${context}.questions`)

      return questions.map((question, index) => {
        const questionContext = `${context}.questions[${index}]`
        const backendQuestion = requireRecord(question, questionContext)

        return {
          difficultyLevel,
          go: requireBoolean(backendQuestion, 'go', questionContext),
          jitterMs: requirePositiveNumber(backendQuestion, 'jitterMs', questionContext),
          order: optionalNumber(backendQuestion, 'order') ?? index + 1,
          responseTimeMs,
        } satisfies SoundTapTrial
      })
    })

    if (backendTrials.length > 0) {
      return {
        responseTimeMs: backendTrials[0].responseTimeMs,
        trials: backendTrials,
      }
    }
  } catch (error) {
    console.warn('[student-web] falling back to local TAP_ON_SOUND trials', error)
  }

  const fallbackTrials = createSoundTapTrials()

  return {
    responseTimeMs: DEFAULT_CONFIG.responseTimeMs,
    trials: fallbackTrials,
  }
}

function toSoundTapProblemResult(result: SoundTapTrialResult, index: number): GameProblemResult {
  const response = result.errorType === 'premature' || result.reactionTimeMs !== null

  return {
    answerChangeCount: 0,
    durationMs: result.reactionTimeMs ?? result.responseTimeMs,
    isCorrect: result.correct,
    orderNo: index + 1,
    presentedPayload: JSON.stringify(result),
    problemId: null,
    resultPayload: {
      errorType: result.errorType,
      difficultyLevel: result.difficultyLevel ?? null,
      go: result.go,
      reactionTimeMs: result.reactionTimeMs,
      response,
      responseTimeMs: result.responseTimeMs,
      trialIndex: index + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: response ? 'TAP' : 'NONE',
  }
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
    responseTimeMs: DEFAULT_CONFIG.responseTimeMs,
  }))
}

function createTargetPosition(): SoundTapTargetPosition {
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
