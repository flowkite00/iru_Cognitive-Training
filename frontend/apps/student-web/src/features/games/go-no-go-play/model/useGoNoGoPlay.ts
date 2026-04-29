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
import type { GoNoGoFeedbackTone, GoNoGoPhase, GoNoGoTrial } from './types'

const FIXATION_MS = 500
const STIMULUS_MS = 900
const FEEDBACK_MS = 350

const LOCAL_TRIALS: GoNoGoTrial[] = [
  { order: 0, stimulusType: 'GO' },
  { order: 1, stimulusType: 'GO' },
  { order: 2, stimulusType: 'NOGO' },
  { order: 3, stimulusType: 'GO' },
  { order: 4, stimulusType: 'NOGO' },
  { order: 5, stimulusType: 'GO' },
]

const FEEDBACK_MESSAGE = {
  goSuccess: '좋아요! GO를 잘 눌렀어요.',
  noGoFail: '이번에는 NO GO라서 기다려야 했어요.',
  goFail: 'GO가 나오면 화면을 눌러야 해요.',
  noGoSuccess: '좋아요! 잘 참고 기다렸어요.',
} as const

export function useGoNoGoPlay() {
  const trials = useMemo(() => readGoNoGoTrials(), [])
  const [phase, setPhase] = useState<GoNoGoPhase>('intro')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [feedbackTone, setFeedbackTone] = useState<GoNoGoFeedbackTone>(null)
  const [feedbackText, setFeedbackText] = useState('')
  const resultHistoryRef = useRef<GameProblemResult[]>([])
  const recordedTrialIndexesRef = useRef<Set<number>>(new Set())
  const stimulusStartedAtRef = useRef<number | null>(null)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const currentTrial = trials[currentIndex] ?? null
  const remainingCount = phase === 'done' ? 0 : Math.max(trials.length - currentIndex, 0)
  const isGoTrial = currentTrial?.stimulusType === 'GO'

  const clearScheduledStep = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }

  const showFeedback = (tone: GoNoGoFeedbackTone, text: string) => {
    clearScheduledStep()
    setFeedbackTone(tone)
    setFeedbackText(text)
    setPhase('feedback')
  }

  const recordTrialResult = (response: boolean) => {
    if (!currentTrial || recordedTrialIndexesRef.current.has(currentIndex)) {
      return
    }

    recordedTrialIndexesRef.current.add(currentIndex)

    const submittedAt = Date.now()
    const startedAt = stimulusStartedAtRef.current ?? submittedAt
    const durationMs = response ? submittedAt - startedAt : currentTrial.stimulusMs ?? STIMULUS_MS
    const isCorrect = currentTrial.stimulusType === 'GO' ? response : !response

    resultHistoryRef.current = [
      ...resultHistoryRef.current,
      {
        answerChangeCount: 0,
        durationMs,
        isCorrect,
        orderNo: currentIndex + 1,
        presentedPayload: JSON.stringify(currentTrial),
        problemId: null,
        resultPayload: {
          difficultyLevel: currentTrial.difficultyLevel ?? null,
          reactionTimeMs: response ? durationMs : null,
          response,
          stimulusType: currentTrial.stimulusType,
          trialIndex: currentIndex + 1,
        },
        resultType: 'TRIAL',
        selectedAnswer: response ? 'TAP' : 'NONE',
      },
    ]
  }

  const moveToNextTrial = () => {
    setCurrentIndex((prevIndex) => {
      const nextIndex = prevIndex + 1

      if (nextIndex >= trials.length) {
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
    resultHistoryRef.current = []
    recordedTrialIndexesRef.current = new Set()
    stimulusStartedAtRef.current = null
    saveAssignedTrainingGameResults('attention', [])
    setPhase('fixation')
  }

  const handleStimulusPress = () => {
    if (phase !== 'stimulus' || !currentTrial) return

    recordTrialResult(true)
    showFeedback(
      currentTrial.stimulusType === 'GO' ? 'correct' : 'wrong',
      currentTrial.stimulusType === 'GO' ? FEEDBACK_MESSAGE.goSuccess : FEEDBACK_MESSAGE.noGoFail,
    )
  }

  useEffect(() => {
    clearScheduledStep()

    if (phase === 'fixation') {
      timeoutRef.current = setTimeout(() => {
        setFeedbackTone(null)
        setFeedbackText('')
        setPhase('stimulus')
      }, currentTrial?.fixationMs ?? FIXATION_MS)
    }

    if (phase === 'stimulus') {
      stimulusStartedAtRef.current = Date.now()
      timeoutRef.current = setTimeout(() => {
        if (!currentTrial) {
          setPhase('done')
          return
        }

        recordTrialResult(false)
        showFeedback(
          currentTrial.stimulusType === 'GO' ? 'wrong' : 'correct',
          currentTrial.stimulusType === 'GO' ? FEEDBACK_MESSAGE.goFail : FEEDBACK_MESSAGE.noGoSuccess,
        )
      }, currentTrial.stimulusMs ?? STIMULUS_MS)
    }

    if (phase === 'feedback') {
      timeoutRef.current = setTimeout(moveToNextTrial, FEEDBACK_MS)
    }

    return clearScheduledStep
  }, [currentTrial, phase])

  useEffect(() => {
    if (phase === 'done') {
      saveAssignedTrainingGameResults('attention', resultHistoryRef.current)
    }
  }, [phase])

  return {
    currentTrial,
    feedbackText,
    feedbackTone,
    handleStimulusPress,
    isGoTrial,
    phase,
    remainingCount,
    startGame,
  }
}

function readGoNoGoTrials(): GoNoGoTrial[] {
  try {
    const payloadLevels = getPayloadLevels(getBackendTrainingGameLevels('attention'), 'GO_NOGO')
    const backendTrials = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
      const context = `GO_NOGO.levels[${levelIndex}].payload`
      const questions = requireArray(payload.questions, `${context}.questions`)
      const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel
      const fixationMs = requirePositiveNumber(payload, 'fixationMs', context)
      const stimulusMs = requirePositiveNumber(payload, 'sdMs', context)

      return questions.map((question, index) => {
        const questionContext = `${context}.questions[${index}]`
        const backendQuestion = requireRecord(question, questionContext)

        return {
          difficultyLevel,
          fixationMs,
          order: optionalNumber(backendQuestion, 'order') ?? index + 1,
          stimulusMs,
          stimulusType: requireBoolean(backendQuestion, 'go', questionContext) ? 'GO' : 'NOGO',
        } satisfies GoNoGoTrial
      })
    })

    return backendTrials.length > 0 ? backendTrials : LOCAL_TRIALS
  } catch (error) {
    console.warn('[student-web] falling back to local GO_NOGO trials', error)
    return LOCAL_TRIALS
  }
}
