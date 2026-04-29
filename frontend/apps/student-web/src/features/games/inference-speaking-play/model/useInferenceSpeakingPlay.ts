import { useEffect, useMemo, useRef, useState } from 'react'

import type { GameProblemResult } from '../../../../shared/api/trainingSession'
import {
  getPayloadLevels,
  optionalNumber,
  requireArray,
  requireDifficultyLevel,
  requirePositiveNumber,
  requireRecord,
  requireString,
  toNullableProblemId,
  toPositiveSeconds,
} from '../../../session-flow/model/backendPayload'
import {
  getBackendTrainingGameLevels,
  saveAssignedTrainingGameResults,
} from '../../../session-flow/model/store'
import {
  readBackendTextChoiceOptions,
  requireAnswerTextChoiceOption,
} from '../../../session-flow/model/textChoicePayload'
import type { InferenceQuestion, InferenceSpeakingPhase } from './types'

type InferenceSession = {
  questionSeconds: number
  questionTimeMs: number
  questions: InferenceQuestion[]
}

export function useInferenceSpeakingPlay() {
  const session = useMemo(() => readInferenceSession(), [])
  const [phase, setPhase] = useState<InferenceSpeakingPhase>('intro')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(session.questionSeconds)
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const questionStartedAtRef = useRef<number | null>(null)
  const resultHistoryRef = useRef<GameProblemResult[]>([])

  const currentQuestion = session.questions[currentIndex] ?? null
  const totalCount = session.questions.length
  const remainingCount = phase === 'done' ? 0 : Math.max(totalCount - currentIndex, 0)

  const clearTimer = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }

  const moveToNextQuestion = (optionId: string | null) => {
    if (currentQuestion) {
      resultHistoryRef.current = [
        ...resultHistoryRef.current,
        toInferenceProblemResult({
          question: currentQuestion,
          questionStartedAt: questionStartedAtRef.current,
          secondsLeft,
          selectedOptionId: optionId,
          trialIndex: currentIndex,
        }),
      ]
    }

    const nextIndex = currentIndex + 1

    if (nextIndex >= totalCount) {
      setPhase('done')
      return
    }

    setSelectedOptionId(null)
    setSecondsLeft(session.questionSeconds)
    questionStartedAtRef.current = Date.now()
    setCurrentIndex(nextIndex)
    setPhase('question')
  }

  const startGame = () => {
    clearTimer()
    setCurrentIndex(0)
    setSecondsLeft(session.questionSeconds)
    setSelectedOptionId(null)
    resultHistoryRef.current = []
    saveAssignedTrainingGameResults('language', [])
    questionStartedAtRef.current = Date.now()
    setPhase('question')
  }

  const selectOption = (optionId: string) => {
    if (phase !== 'question') return

    clearTimer()
    setSelectedOptionId(optionId)
    moveToNextQuestion(optionId)
  }

  useEffect(() => {
    clearTimer()

    if (phase === 'question') {
      intervalRef.current = setInterval(() => {
        setSecondsLeft((value) => Math.max(value - 1, 0))
      }, 1000)
    }

    return clearTimer
  }, [currentIndex, phase])

  useEffect(() => {
    if (phase === 'question' && secondsLeft === 0) {
      clearTimer()
      moveToNextQuestion(null)
    }
  }, [phase, secondsLeft])

  useEffect(() => {
    if (phase === 'done') {
      saveAssignedTrainingGameResults('language', resultHistoryRef.current)
    }
  }, [phase])

  return {
    currentQuestion,
    phase,
    remainingCount,
    secondsLeft,
    selectOption,
    selectedOptionId,
    startGame,
    totalCount,
  }
}

function readInferenceSession(): InferenceSession {
  try {
    const payloadLevels = getPayloadLevels(getBackendTrainingGameLevels('language'), 'REASONING_SPEECH')
    const questions = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
      const context = `REASONING_SPEECH.levels[${levelIndex}].payload`
      const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel
      const levelQuestions = requireArray(payload.questions, `${context}.questions`)

      return levelQuestions.map((question, index) =>
        toInferenceQuestion(question, difficultyLevel, `${context}.questions[${index}]`),
      )
    })

    if (questions.length > 0) {
      const questionTimeMs = requirePositiveNumber(
        payloadLevels[0].payload,
        'answerTimeMs',
        'REASONING_SPEECH.levels[0].payload',
      )

      return {
        questionSeconds: toPositiveSeconds(questionTimeMs),
        questionTimeMs,
        questions,
      }
    }
  } catch (error) {
    console.warn('[student-web] falling back to local REASONING_SPEECH questions', error)
  }

  return {
    questionSeconds: 10,
    questionTimeMs: 10000,
    questions: [
      {
        answerId: 'option-1',
        id: 'local-inference-1',
        level: 1,
        options: [
          { id: 'option-1', text: '비가 오고 있어서' },
          { id: 'option-2', text: '배가 고파서' },
          { id: 'option-3', text: '잠을 자고 싶어서' },
        ],
        passage: '민수는 우산을 들고 밖으로 나갔어요.',
        question: '민수가 우산을 들고 나간 까닭은 무엇일까요?',
      },
    ],
  }
}

function toInferenceQuestion(
  question: unknown,
  difficultyLevel: number,
  context: string,
): InferenceQuestion {
  const backendQuestion = requireRecord(question, context)
  const options = readBackendTextChoiceOptions(backendQuestion.options, `${context}.options`)
  const answer = requireAnswerTextChoiceOption(options, `${context}.options`)

  return {
    answerId: answer.id,
    id: requireString(backendQuestion, 'questionId', context),
    level: requireDifficultyLevel(difficultyLevel, [1, 2, 3] as const, 'REASONING_SPEECH.difficultyLevel'),
    options: options.map((option) => ({ id: option.id, text: option.text })),
    passage: requireString(backendQuestion, 'storyText', context),
    question: requireString(backendQuestion, 'question', context),
  }
}

function toInferenceProblemResult({
  question,
  questionStartedAt,
  secondsLeft,
  selectedOptionId,
  trialIndex,
}: {
  question: InferenceQuestion
  questionStartedAt: number | null
  secondsLeft: number
  selectedOptionId: string | null
  trialIndex: number
}): GameProblemResult {
  const submittedAt = Date.now()

  return {
    answerChangeCount: 0,
    durationMs: submittedAt - (questionStartedAt ?? submittedAt),
    isCorrect: selectedOptionId === question.answerId,
    orderNo: trialIndex + 1,
    presentedPayload: JSON.stringify(question),
    problemId: toNullableProblemId(question.id),
    resultPayload: {
      answerId: question.answerId,
      difficultyLevel: question.level,
      questionId: question.id,
      secondsLeft,
      selectedOptionId,
      trialIndex: trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: selectedOptionId ?? 'NONE',
  }
}
