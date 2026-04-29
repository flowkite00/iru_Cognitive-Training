import { useEffect, useRef, useState } from 'react'

import type { AreaId } from '../../../entities/training'
import type { GameProblemResult } from '../../../shared/api/trainingSession'
import type {
  BackendImageChoiceOption,
  BackendImageChoiceProblem,
} from './imageChoicePayload'
import {
  toImageChoiceProblemResult,
  toImageChoiceTimeoutResult,
} from './imageChoicePayload'
import { saveAssignedTrainingGameResults } from './store'

const ADVANCE_DELAY_MS = 450

export type ImageChoiceProblem<TOption extends BackendImageChoiceOption> =
  Omit<BackendImageChoiceProblem, 'options'> & {
    options: TOption[]
  }

export function useBackendImageChoiceGame<
  TOption extends BackendImageChoiceOption,
  TProblem extends ImageChoiceProblem<TOption>,
>({
  areaId,
  problems,
}: {
  areaId: AreaId
  problems: readonly TProblem[]
}) {
  const [phase, setPhase] = useState<'intro' | 'play'>('intro')
  const [currentProblemIndex, setCurrentProblemIndex] = useState(0)
  const [selectedChoiceId, setSelectedChoiceId] = useState<number | null>(null)
  const [completedCount, setCompletedCount] = useState(0)
  const [isInteractionLocked, setIsInteractionLocked] = useState(false)
  const questionStartedAtRef = useRef(0)
  const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const questionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const backendResultsRef = useRef<GameProblemResult[]>([])

  const currentProblem = problems[currentProblemIndex] ?? null
  const isSessionComplete = completedCount >= problems.length
  const remainingQuestionCount = isSessionComplete ? 0 : problems.length - currentProblemIndex
  const boardImage = problems[0].boardImage
  const introOptionImages = problems[0].options.slice(0, 2).map((option) => option.image)

  const clearQuestionTimeout = () => {
    if (questionTimeoutRef.current) {
      clearTimeout(questionTimeoutRef.current)
      questionTimeoutRef.current = null
    }
  }

  const advanceAfterCurrentProblem = () => {
    if (currentProblemIndex < problems.length - 1) {
      advanceTimeoutRef.current = setTimeout(() => {
        questionStartedAtRef.current = Date.now()
        setSelectedChoiceId(null)
        setIsInteractionLocked(false)
        setCurrentProblemIndex((previous) => previous + 1)
      }, ADVANCE_DELAY_MS)
      return
    }

    setSelectedChoiceId(null)
    setIsInteractionLocked(false)
  }

  const completeCurrentProblem = (option: TOption | null) => {
    if (phase !== 'play' || isInteractionLocked || !currentProblem) return

    clearQuestionTimeout()
    const responseTimeMs = Date.now() - questionStartedAtRef.current

    setIsInteractionLocked(true)
    setSelectedChoiceId(option?.choiceId ?? null)
    setCompletedCount((previous) => previous + 1)
    backendResultsRef.current = [
      ...backendResultsRef.current,
      option
        ? toImageChoiceProblemResult({
            option,
            problem: currentProblem,
            responseTimeMs,
            trialIndex: currentProblemIndex,
          })
        : toImageChoiceTimeoutResult({
            problem: currentProblem,
            trialIndex: currentProblemIndex,
          }),
    ]

    advanceAfterCurrentProblem()
  }

  const startGame = () => {
    if (advanceTimeoutRef.current) {
      clearTimeout(advanceTimeoutRef.current)
      advanceTimeoutRef.current = null
    }
    clearQuestionTimeout()

    setCurrentProblemIndex(0)
    setSelectedChoiceId(null)
    setCompletedCount(0)
    backendResultsRef.current = []
    saveAssignedTrainingGameResults(areaId, [])
    setIsInteractionLocked(false)
    questionStartedAtRef.current = Date.now()
    setPhase('play')
  }

  useEffect(() => {
    return () => {
      if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current)
      if (questionTimeoutRef.current) clearTimeout(questionTimeoutRef.current)
    }
  }, [])

  useEffect(() => {
    clearQuestionTimeout()

    if (phase !== 'play' || isSessionComplete || isInteractionLocked || !currentProblem) return

    questionTimeoutRef.current = setTimeout(() => {
      completeCurrentProblem(null)
    }, currentProblem.answerTimeMs)

    return clearQuestionTimeout
  }, [currentProblem, isInteractionLocked, isSessionComplete, phase])

  useEffect(() => {
    if (isSessionComplete) {
      saveAssignedTrainingGameResults(areaId, backendResultsRef.current)
    }
  }, [areaId, isSessionComplete])

  return {
    boardImage,
    currentProblem,
    handleOptionSelect: completeCurrentProblem,
    introOptionImages,
    isInteractionLocked,
    isSessionComplete,
    phase,
    remainingQuestionCount,
    selectedChoiceId,
    startGame,
  }
}
