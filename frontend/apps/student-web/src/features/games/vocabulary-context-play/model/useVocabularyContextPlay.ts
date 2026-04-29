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
import type { VocabularyContextPhase, VocabularyQuestion } from './types'

const EMPTY_STT_TRANSCRIPT = ''

type VocabularySession = {
  answerSeconds: number
  answerTimeMs: number
  questions: VocabularyQuestion[]
  sttSeconds: number
  totalTimeLimitMs: number
}

export function useVocabularyContextPlay() {
  const session = useMemo(() => readVocabularySession(), [])
  const [phase, setPhase] = useState<VocabularyContextPhase>('intro')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answerSecondsLeft, setAnswerSecondsLeft] = useState(session.answerSeconds)
  const [sttSecondsLeft, setSttSecondsLeft] = useState(session.sttSeconds)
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

  const appendResponse = (sttText: string) => {
    if (!currentQuestion) return

    resultHistoryRef.current = [
      ...resultHistoryRef.current,
      toVocabularyProblemResult({
        answerSecondsLeft,
        question: currentQuestion,
        questionStartedAt: questionStartedAtRef.current,
        selectedOptionId,
        sttText,
        trialIndex: currentIndex,
      }),
    ]
  }

  const moveToNextQuestion = () => {
    const nextIndex = currentIndex + 1

    if (nextIndex >= totalCount) {
      setPhase('done')
      return
    }

    setSelectedOptionId(null)
    setAnswerSecondsLeft(session.answerSeconds)
    questionStartedAtRef.current = Date.now()
    setCurrentIndex(nextIndex)
    setPhase('question')
  }

  const goToStt = (optionId: string | null) => {
    clearTimer()
    setSelectedOptionId(optionId)
    setSttSecondsLeft(session.sttSeconds)
    setPhase('stt')
  }

  const startGame = () => {
    clearTimer()
    setCurrentIndex(0)
    resultHistoryRef.current = []
    saveAssignedTrainingGameResults('language', [])
    setSelectedOptionId(null)
    setAnswerSecondsLeft(session.answerSeconds)
    setSttSecondsLeft(session.sttSeconds)
    questionStartedAtRef.current = Date.now()
    setPhase('question')
  }

  const selectOption = (optionId: string) => {
    if (phase !== 'question') return

    goToStt(optionId)
  }

  const finishSttStep = () => {
    if (phase !== 'stt') return

    appendResponse(EMPTY_STT_TRANSCRIPT)
    moveToNextQuestion()
  }

  useEffect(() => {
    clearTimer()

    if (phase === 'question') {
      intervalRef.current = setInterval(() => {
        setAnswerSecondsLeft((value) => Math.max(value - 1, 0))
      }, 1000)
    }

    if (phase === 'stt') {
      intervalRef.current = setInterval(() => {
        setSttSecondsLeft((value) => Math.max(value - 1, 0))
      }, 1000)
    }

    return clearTimer
  }, [currentIndex, phase])

  useEffect(() => {
    if (phase === 'question' && answerSecondsLeft === 0) {
      goToStt(null)
    }
  }, [answerSecondsLeft, phase])

  useEffect(() => {
    if (phase === 'stt' && sttSecondsLeft === 0) {
      clearTimer()
      appendResponse(EMPTY_STT_TRANSCRIPT)
      moveToNextQuestion()
    }
  }, [phase, sttSecondsLeft])

  useEffect(() => {
    if (phase === 'done') {
      saveAssignedTrainingGameResults('language', resultHistoryRef.current)
    }
  }, [phase])

  return {
    answerSecondsLeft,
    currentQuestion,
    finishSttStep,
    phase,
    remainingCount,
    selectOption,
    selectedOptionId,
    startGame,
    sttSecondsLeft,
    totalCount,
    totalTimeLimitMs: session.totalTimeLimitMs,
  }
}

function readVocabularySession(): VocabularySession {
  try {
    const payloadLevels = getPayloadLevels(
      getBackendTrainingGameLevels('language'),
      'VOCABULARY_COMPREHENSION',
    )
    const questions = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
      const context = `VOCABULARY_COMPREHENSION.levels[${levelIndex}].payload`
      const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel
      const levelQuestions = requireArray(payload.questions, `${context}.questions`)

      return levelQuestions.map((question, index) =>
        toVocabularyQuestion(question, difficultyLevel, `${context}.questions[${index}]`),
      )
    })

    if (questions.length > 0) {
      const firstPayload = payloadLevels[0].payload
      const answerTimeMs = requirePositiveNumber(
        firstPayload,
        'answerTimeMs',
        'VOCABULARY_COMPREHENSION.levels[0].payload',
      )
      const sttTimeMs = requirePositiveNumber(
        firstPayload,
        'sttTimeMs',
        'VOCABULARY_COMPREHENSION.levels[0].payload',
      )
      const totalSessionTimeSeconds = optionalNumber(firstPayload, 'totalSessionTime')

      return {
        answerSeconds: toPositiveSeconds(answerTimeMs),
        answerTimeMs,
        questions,
        sttSeconds: toPositiveSeconds(sttTimeMs),
        totalTimeLimitMs:
          totalSessionTimeSeconds && totalSessionTimeSeconds > 0
            ? totalSessionTimeSeconds * 1000
            : questions.length * (answerTimeMs + sttTimeMs),
      }
    }
  } catch (error) {
    console.warn('[student-web] falling back to local VOCABULARY_COMPREHENSION questions', error)
  }

  return {
    answerSeconds: 8,
    answerTimeMs: 8000,
    questions: [
      {
        answerId: 'option-2',
        id: 'local-vocabulary-1',
        level: 1,
        options: [
          { id: 'option-1', text: '달렸다' },
          { id: 'option-2', text: '마셨다' },
          { id: 'option-3', text: '접었다' },
        ],
        passage: '목이 말라서 물을 ____.',
        question: '빈칸에 들어갈 알맞은 말을 골라주세요.',
        targetWord: '물',
      },
    ],
    sttSeconds: 3,
    totalTimeLimitMs: 11000,
  }
}

function toVocabularyQuestion(
  question: unknown,
  difficultyLevel: number,
  context: string,
): VocabularyQuestion {
  const backendQuestion = requireRecord(question, context)
  const options = readBackendTextChoiceOptions(backendQuestion.options, `${context}.options`)
  const answerOption = requireAnswerTextChoiceOption(options, `${context}.options`)

  return {
    answerId: answerOption.id,
    id: requireString(backendQuestion, 'questionId', context),
    level: requireDifficultyLevel(difficultyLevel, [1, 2, 3] as const, 'VOCABULARY_COMPREHENSION.difficultyLevel'),
    options: options.map((option) => ({ id: option.id, text: option.text })),
    passage: requireString(backendQuestion, 'contextSentence', context),
    question: requireString(backendQuestion, 'question', context),
    targetWord: requireString(backendQuestion, 'targetWord', context),
  }
}

function toVocabularyProblemResult({
  answerSecondsLeft,
  question,
  questionStartedAt,
  selectedOptionId,
  sttText,
  trialIndex,
}: {
  answerSecondsLeft: number
  question: VocabularyQuestion
  questionStartedAt: number | null
  selectedOptionId: string | null
  sttText: string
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
      answerTimeRemaining: answerSecondsLeft,
      difficultyLevel: question.level,
      questionId: question.id,
      selectedOptionId,
      sttText,
      targetWord: question.targetWord,
      trialIndex: trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: selectedOptionId ?? 'NONE',
  }
}
