import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { GameProblemResult } from '../../../../shared/api/trainingSession'
import {
  getPayloadLevels,
  optionalNumber,
  requireArray,
  requireNumber,
  requireNumberArray,
  requirePositiveNumber,
  requireRecord,
  requireString,
} from '../../../session-flow/model/backendPayload'
import {
  getBackendTrainingGameLevels,
  saveAssignedTrainingGameResults,
} from '../../../session-flow/model/store'
import type {
  DigitSpanMode,
  DigitSpanOutcome,
  DigitSpanProblem,
  DigitSpanSessionProblems,
  DigitSpanStage,
} from './types'

const TRANSITION_SECONDS = 2
const DIGIT_SPEECH_GAP_MS = 720
const ADVANCE_AFTER_ANSWER_MS = 450

type DigitSpanSession = {
  problems: DigitSpanSessionProblems
  totalTimeLimitMs: number
}

export function useDigitSpanMemoryPlay() {
  const session = useMemo(() => readDigitSpanSession(), [])
  const [stage, setStage] = useState<DigitSpanStage>('intro')
  const [mode, setMode] = useState<DigitSpanMode>('forward')
  const [problemIndex, setProblemIndex] = useState(0)
  const [enteredDigits, setEnteredDigits] = useState<number[]>([])
  const [transitionRemainingSeconds, setTransitionRemainingSeconds] = useState(TRANSITION_SECONDS)
  const [outcome, setOutcome] = useState<DigitSpanOutcome>(null)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [pressedDigit, setPressedDigit] = useState<number | null>(null)

  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const roundTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const speechTimersRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const roundSettledRef = useRef(false)
  const roundStartedAtRef = useRef<number | null>(null)
  const resultHistoryRef = useRef<GameProblemResult[]>([])
  const enteredDigitsRef = useRef<number[]>([])

  const sessionProblems = session.problems
  const currentProblem =
    sessionProblems[mode][Math.min(problemIndex, sessionProblems[mode].length - 1)]
  const expectedDigits = currentProblem.answerSequence
  const inputLocked = stage !== 'playing' || isSpeaking || !!outcome
  const remainingCount = getRemainingDigitSpanProblemCount(sessionProblems, mode, problemIndex, stage)

  const stopSpeechPlayback = useCallback(() => {
    speechTimersRef.current.forEach((timer) => window.clearTimeout(timer))
    speechTimersRef.current = []
    window.speechSynthesis?.cancel()
  }, [])

  const clearTimers = useCallback(() => {
    if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current)
    if (roundTimerRef.current) window.clearTimeout(roundTimerRef.current)
    advanceTimerRef.current = null
    roundTimerRef.current = null
  }, [])

  const resetSession = useCallback(() => {
    clearTimers()
    stopSpeechPlayback()
    resultHistoryRef.current = []
    saveAssignedTrainingGameResults('memory', [])
    setStage('playing')
    setMode('forward')
    setProblemIndex(0)
    enteredDigitsRef.current = []
    setEnteredDigits([])
    setTransitionRemainingSeconds(TRANSITION_SECONDS)
    setOutcome(null)
    setPressedDigit(null)
  }, [clearTimers, stopSpeechPlayback])

  const playSequence = useCallback(
    (sequence: number[]) => {
      stopSpeechPlayback()
      setIsSpeaking(true)

      sequence.forEach((digit, index) => {
        const timer = window.setTimeout(() => {
          const utterance = new SpeechSynthesisUtterance(String(digit))
          utterance.lang = 'ko-KR'
          utterance.pitch = 1.06
          utterance.rate = 0.82
          window.speechSynthesis?.speak(utterance)
        }, index * DIGIT_SPEECH_GAP_MS)

        speechTimersRef.current.push(timer)
      })

      const doneTimer = window.setTimeout(() => {
        setIsSpeaking(false)
      }, sequence.length * DIGIT_SPEECH_GAP_MS + 260)
      speechTimersRef.current.push(doneTimer)
    },
    [stopSpeechPlayback],
  )

  const advanceAfterProblem = useCallback(
    (completedMode: DigitSpanMode, completedProblemIndex: number) => {
      stopSpeechPlayback()
      clearTimers()
      setIsSpeaking(false)
      enteredDigitsRef.current = []
      setEnteredDigits([])
      setOutcome(null)
      setPressedDigit(null)

      if (completedMode === 'forward') {
        if (completedProblemIndex >= sessionProblems.forward.length - 1) {
          if (sessionProblems.backward.length === 0) {
            setStage('finished')
            return
          }

          setTransitionRemainingSeconds(TRANSITION_SECONDS)
          setProblemIndex(0)
          setStage('transition')
          return
        }

        setProblemIndex(completedProblemIndex + 1)
        return
      }

      if (completedProblemIndex >= sessionProblems.backward.length - 1) {
        setStage('finished')
        return
      }

      setProblemIndex(completedProblemIndex + 1)
    },
    [clearTimers, sessionProblems, stopSpeechPlayback],
  )

  const recordRoundResult = useCallback(
    (candidateDigits: number[], nextOutcome: Exclude<DigitSpanOutcome, null>) => {
      resultHistoryRef.current = [
        ...resultHistoryRef.current,
        toDigitSpanProblemResult({
          candidateDigits,
          durationMs: Math.round(performance.now() - (roundStartedAtRef.current ?? performance.now())),
          outcome: nextOutcome,
          problem: currentProblem,
          trialIndex: resultHistoryRef.current.length,
        }),
      ]
    },
    [currentProblem],
  )

  const settleRound = useCallback(
    (candidateDigits: number[]) => {
      if (roundSettledRef.current) return

      const nextOutcome = areSameDigits(candidateDigits, expectedDigits) ? 'success' : 'failed'
      roundSettledRef.current = true
      recordRoundResult(candidateDigits, nextOutcome)
      setOutcome(nextOutcome)
      if (roundTimerRef.current) window.clearTimeout(roundTimerRef.current)
      advanceTimerRef.current = window.setTimeout(() => {
        advanceAfterProblem(currentProblem.mode, problemIndex)
      }, ADVANCE_AFTER_ANSWER_MS)
    },
    [advanceAfterProblem, currentProblem.mode, expectedDigits, problemIndex, recordRoundResult],
  )

  const handleDigitPress = (digit: number) => {
    if (inputLocked || enteredDigits.length >= expectedDigits.length) return

    setPressedDigit(digit)
    window.setTimeout(() => setPressedDigit(null), 180)

    const nextDigits = [...enteredDigits, digit]
    enteredDigitsRef.current = nextDigits
    setEnteredDigits(nextDigits)

    if (nextDigits.length === expectedDigits.length) {
      settleRound(nextDigits)
    }
  }

  useEffect(() => {
    return () => {
      clearTimers()
      stopSpeechPlayback()
    }
  }, [clearTimers, stopSpeechPlayback])

  useEffect(() => {
    if (stage !== 'transition') return

    const tickInterval = window.setInterval(() => {
      setTransitionRemainingSeconds((value) => Math.max(value - 1, 0))
    }, 1000)
    const transitionTimer = window.setTimeout(() => {
      setMode('backward')
      setProblemIndex(0)
      enteredDigitsRef.current = []
      setEnteredDigits([])
      setOutcome(null)
      setStage('playing')
    }, TRANSITION_SECONDS * 1000)

    return () => {
      window.clearInterval(tickInterval)
      window.clearTimeout(transitionTimer)
    }
  }, [stage])

  useEffect(() => {
    if (stage !== 'playing') return

    if (roundTimerRef.current) window.clearTimeout(roundTimerRef.current)
    roundSettledRef.current = false
    roundStartedAtRef.current = performance.now()
    enteredDigitsRef.current = []
    setEnteredDigits([])
    playSequence(currentProblem.sequence)

    roundTimerRef.current = window.setTimeout(() => {
      if (!roundSettledRef.current) {
        roundSettledRef.current = true
        recordRoundResult(enteredDigitsRef.current, 'failed')
        setOutcome('failed')
      }

      advanceAfterProblem(currentProblem.mode, problemIndex)
    }, currentProblem.dwellMs)

    return () => {
      if (roundTimerRef.current) window.clearTimeout(roundTimerRef.current)
    }
  }, [
    advanceAfterProblem,
    currentProblem.dwellMs,
    currentProblem.id,
    currentProblem.mode,
    currentProblem.sequence,
    playSequence,
    problemIndex,
    recordRoundResult,
    stage,
  ])

  useEffect(() => {
    if (stage === 'finished') {
      saveAssignedTrainingGameResults('memory', resultHistoryRef.current)
    }
  }, [stage])

  return {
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
    resetSession,
    startGame: resetSession,
    stage,
    transitionRemainingSeconds,
  }
}

function readDigitSpanSession(): DigitSpanSession {
  try {
    const payloadLevels = getPayloadLevels(getBackendTrainingGameLevels('memory'), 'DIGIT_SPAN')
    let totalSessionSeconds = 0
    const problems = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
      const context = `DIGIT_SPAN.levels[${levelIndex}].payload`
      const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel
      const forwardResponseTimeMs = requirePositiveNumber(payload, 'forwardResponseTimeMs', context)
      const backwardResponseTimeMs = requirePositiveNumber(payload, 'backwardResponseTimeMs', context)
      const levelTotalSessionTime = optionalNumber(payload, 'totalSessionTime')
      const questions = requireArray(payload.questions, `${context}.questions`)

      totalSessionSeconds = Math.max(totalSessionSeconds, levelTotalSessionTime ?? 0)

      return questions.map((question, index) =>
        toDigitSpanProblem(
          question,
          { backwardResponseTimeMs, difficultyLevel, forwardResponseTimeMs, levelIndex },
          `${context}.questions[${index}]`,
        ),
      )
    })
    const sessionProblems = {
      backward: problems.filter((problem) => problem.mode === 'backward'),
      forward: problems.filter((problem) => problem.mode === 'forward'),
    }

    if (sessionProblems.forward.length > 0) {
      return {
        problems: sessionProblems,
        totalTimeLimitMs:
          totalSessionSeconds > 0
            ? totalSessionSeconds * 1000
            : problems.reduce((sum, problem) => sum + problem.dwellMs, 0),
      }
    }
  } catch (error) {
    console.warn('[student-web] falling back to local DIGIT_SPAN problems', error)
  }

  return {
    problems: {
      backward: [
        {
          answerSequence: [9, 2, 7, 4],
          difficultyLevel: 1,
          dwellMs: 9000,
          id: 'local-digit-backward-1',
          mode: 'backward',
          order: 2,
          sequence: [4, 7, 2, 9],
        },
      ],
      forward: [
        {
          answerSequence: [4, 7, 2, 9],
          difficultyLevel: 1,
          dwellMs: 9000,
          id: 'local-digit-forward-1',
          mode: 'forward',
          order: 1,
          sequence: [4, 7, 2, 9],
        },
      ],
    },
    totalTimeLimitMs: 18000,
  }
}

function toDigitSpanProblem(
  question: unknown,
  config: {
    backwardResponseTimeMs: number
    difficultyLevel: number
    forwardResponseTimeMs: number
    levelIndex: number
  },
  context: string,
): DigitSpanProblem {
  const backendQuestion = requireRecord(question, context)
  const mode = readMode(requireString(backendQuestion, 'mode', context), `${context}.mode`)
  const sequence = requireNumberArray(backendQuestion.digitSequence, `${context}.digitSequence`)
  const answerSequence = requireNumberArray(backendQuestion.answerSequence, `${context}.answerSequence`)
  const order = requireNumber(backendQuestion, 'order', context)

  return {
    answerSequence,
    difficultyLevel: config.difficultyLevel,
    dwellMs: mode === 'forward' ? config.forwardResponseTimeMs : config.backwardResponseTimeMs,
    id: `backend-digit-span-${config.levelIndex}-${mode}-${order}`,
    mode,
    order,
    sequence,
  }
}

function toDigitSpanProblemResult({
  candidateDigits,
  durationMs,
  outcome,
  problem,
  trialIndex,
}: {
  candidateDigits: number[]
  durationMs: number
  outcome: Exclude<DigitSpanOutcome, null>
  problem: DigitSpanProblem
  trialIndex: number
}): GameProblemResult {
  return {
    answerChangeCount: 0,
    durationMs,
    isCorrect: outcome === 'success',
    orderNo: trialIndex + 1,
    presentedPayload: JSON.stringify({
      mode: problem.mode,
      order: problem.order,
      sequence: problem.sequence,
    }),
    problemId: null,
    resultPayload: {
      answerSequence: problem.answerSequence,
      difficultyLevel: problem.difficultyLevel,
      enteredDigits: candidateDigits,
      mode: problem.mode,
      order: problem.order,
      outcome,
      sequence: problem.sequence,
      trialIndex: trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: candidateDigits.length > 0 ? candidateDigits.join('') : 'NONE',
  }
}

function readMode(value: string, context: string): DigitSpanMode {
  if (value === 'forward' || value === 'backward') {
    return value
  }

  throw new Error(`${context}: expected forward or backward.`)
}

function areSameDigits(left: readonly number[], right: readonly number[]) {
  return left.length === right.length && left.every((digit, index) => digit === right[index])
}

function getRemainingDigitSpanProblemCount(
  sessionProblems: DigitSpanSessionProblems,
  mode: DigitSpanMode,
  problemIndex: number,
  stage: DigitSpanStage,
) {
  if (stage === 'finished') return 0
  if (stage === 'intro') return sessionProblems.forward.length + sessionProblems.backward.length

  if (mode === 'forward') {
    return Math.max(sessionProblems.forward.length - problemIndex, 0) + sessionProblems.backward.length
  }

  return Math.max(sessionProblems.backward.length - problemIndex, 0)
}
