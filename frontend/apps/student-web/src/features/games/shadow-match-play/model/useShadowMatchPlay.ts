import { useEffect, useMemo, useRef, useState } from 'react'

import { attentionAssets } from '../../../../assets'
import {
  getPayloadLevels,
  optionalNumber,
  requireArray,
  requireBoolean,
  requireNumber,
  requirePositiveNumber,
  requireRecord,
  requireString,
  toNullableProblemId,
} from '../../../session-flow/model/backendPayload'
import {
  getBackendTrainingGameLevels,
  saveAssignedTrainingGameResults,
} from '../../../session-flow/model/store'
import type { GameProblemResult } from '../../../../shared/api/trainingSession'
import type { ShadowMatchLevel, ShadowMatchOption, ShadowMatchOptionId, ShadowMatchPhase } from './types'

export function useShadowMatchPlay() {
  const sequence = useMemo<readonly ShadowMatchLevel[]>(() => readShadowMatchLevels(), [])
  const totalProblemCount = sequence.length
  const [phase, setPhase] = useState<ShadowMatchPhase>('intro')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [selectedOptionId, setSelectedOptionId] = useState<ShadowMatchOptionId | null>(null)
  const questionStartedAtRef = useRef<number | null>(null)
  const resultHistoryRef = useRef<GameProblemResult[]>([])

  const currentLevel = sequence[currentIndex] ?? sequence[0]
  const remainingCount = phase === 'done' ? 0 : totalProblemCount - currentIndex

  const startGame = () => {
    setCurrentIndex(0)
    setSelectedOptionId(null)
    questionStartedAtRef.current = Date.now()
    resultHistoryRef.current = []
    saveAssignedTrainingGameResults('attention', [])
    setPhase('playing')
  }

  const restart = () => {
    setCurrentIndex(0)
    setSelectedOptionId(null)
    questionStartedAtRef.current = null
    resultHistoryRef.current = []
    setPhase('intro')
  }

  const completeProblem = (selectedOption: ShadowMatchOption | null) => {
    if (phase !== 'playing') return

    setSelectedOptionId(selectedOption?.id ?? null)
    resultHistoryRef.current = [
      ...resultHistoryRef.current,
      toShadowProblemResult({
        level: currentLevel,
        option: selectedOption,
        questionStartedAt: questionStartedAtRef.current,
        trialIndex: currentIndex,
      }),
    ]

    if (currentIndex >= totalProblemCount - 1) {
      saveAssignedTrainingGameResults('attention', resultHistoryRef.current)
      setPhase('done')
      setSelectedOptionId(null)
      return
    }

    setCurrentIndex((current) => current + 1)
    questionStartedAtRef.current = Date.now()
    setSelectedOptionId(null)
  }

  const handleOptionPress = (optionId: ShadowMatchOptionId) => {
    const selectedOption = currentLevel.options.find((option) => option.id === optionId) ?? null

    completeProblem(selectedOption)
  }

  useEffect(() => {
    if (phase !== 'playing' || !currentLevel.answerTimeMs) {
      return
    }

    const timeout = setTimeout(() => {
      completeProblem(null)
    }, currentLevel.answerTimeMs)

    return () => clearTimeout(timeout)
  }, [currentIndex, currentLevel.answerTimeMs, phase])

  return {
    currentLevel,
    currentProblemNumber: currentIndex + 1,
    handleOptionPress,
    phase,
    remainingCount,
    restart,
    selectedOptionId,
    startGame,
    totalProblemCount,
  }
}

function readShadowMatchLevels(): ShadowMatchLevel[] {
  try {
    const payloadLevels = getPayloadLevels(getBackendTrainingGameLevels('attention'), 'SHADOW')
    const backendLevels = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
      const context = `SHADOW.levels[${levelIndex}].payload`
      const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel
      const answerTimeMs = requirePositiveNumber(payload, 'answerTimeMs', context)
      const questions = requireArray(payload.questions, `${context}.questions`)

      return questions.map((question, questionIndex) => {
        const questionContext = `${context}.questions[${questionIndex}]`
        const backendQuestion = requireRecord(question, questionContext)
        const questionId = String(requireNumber(backendQuestion, 'questionId', questionContext))
        const options = requireArray(backendQuestion.options, `${questionContext}.options`)
          .map((option, optionIndex) => {
            const optionContext = `${questionContext}.options[${optionIndex}]`
            const backendOption = requireRecord(option, optionContext)
            const optionOrder = optionalNumber(backendOption, 'optionOrder') ?? optionIndex

            return {
              id: String(requireNumber(backendOption, 'optionId', optionContext)),
              image: requireString(backendOption, 'optionImageUrl', optionContext),
              isAnswer: requireBoolean(backendOption, 'isAnswer', optionContext),
              label: String(optionOrder + 1),
              optionOrder,
            }
          })
          .sort((first, second) => (first.optionOrder ?? 0) - (second.optionOrder ?? 0))
        const answer = options.find((option) => option.isAnswer)

        if (!answer) {
          throw new Error(`${questionContext}.options: expected answer option.`)
        }

        return {
          answerId: answer.id,
          answerTimeMs,
          difficultyLevel,
          guideText: '문제와 같은 그림자를 골라주세요.',
          id: `backend-shadow-${levelIndex}-${questionId}`,
          options,
          problemImage: requireString(backendQuestion, 'questionImageUrl', questionContext),
          questionId,
        } satisfies ShadowMatchLevel
      })
    })

    return backendLevels.length > 0 ? backendLevels : toLocalShadowLevels()
  } catch (error) {
    console.warn('[student-web] falling back to local SHADOW levels', error)
    return toLocalShadowLevels()
  }
}

function toLocalShadowLevels(): ShadowMatchLevel[] {
  return attentionAssets.shadowMatch.map((level) => ({
    ...level,
    answerId: level.options[0]?.id ?? 'A',
  }))
}

function toShadowProblemResult({
  level,
  option,
  questionStartedAt,
  trialIndex,
}: {
  level: ShadowMatchLevel
  option: ShadowMatchOption | null
  questionStartedAt: number | null
  trialIndex: number
}): GameProblemResult {
  const submittedAt = Date.now()

  return {
    answerChangeCount: 0,
    durationMs: option ? submittedAt - (questionStartedAt ?? submittedAt) : level.answerTimeMs ?? null,
    isCorrect: option?.id === level.answerId,
    orderNo: trialIndex + 1,
    presentedPayload: JSON.stringify({
      options: level.options.map((item) => ({
        id: item.id,
        isAnswer: item.isAnswer,
        optionOrder: item.optionOrder,
      })),
      questionId: level.questionId ?? null,
    }),
    problemId: level.questionId == null ? null : toNullableProblemId(level.questionId),
    resultPayload: {
      answerId: level.answerId,
      answerTimeMs: level.answerTimeMs ?? null,
      difficultyLevel: level.difficultyLevel ?? null,
      questionId: level.questionId ?? null,
      selectedOptionId: option?.id ?? null,
      timeout: option === null,
      trialIndex: trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: option?.id ?? 'NONE',
  }
}
