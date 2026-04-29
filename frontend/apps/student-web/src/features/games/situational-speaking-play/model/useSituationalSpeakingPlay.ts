import { useEffect, useMemo, useRef, useState } from 'react'

import { languageAssets } from '../../../../assets'
import type { GameProblemResult } from '../../../../shared/api/trainingSession'
import {
  getPayloadLevels,
  optionalNumber,
  optionalString,
  requireArray,
  requireBoolean,
  requireDifficultyLevel,
  requirePositiveNumber,
  requireRecord,
  requireString,
  toNullableProblemId,
} from '../../../session-flow/model/backendPayload'
import {
  getBackendTrainingGameLevels,
  saveAssignedTrainingGameResults,
} from '../../../session-flow/model/store'
import type {
  SituationalChoiceKind,
  SituationalSpeakingChoice,
  SituationalSpeakingPhase,
  SituationalSpeakingProblem,
} from './types'

const SELECTED_HOLD_MS = 900

type SituationalSession = {
  problems: SituationalSpeakingProblem[]
  totalTimeLimitMs: number
}

export function useSituationalSpeakingPlay() {
  const session = useMemo(() => readSituationalSession(), [])
  const [phase, setPhase] = useState<SituationalSpeakingPhase>('intro')
  const [roundIndex, setRoundIndex] = useState(0)
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null)
  const roundSettledRef = useRef(false)
  const roundTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const selectedHoldTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const roundStartedAtRef = useRef<number | null>(null)
  const resultHistoryRef = useRef<GameProblemResult[]>([])
  const phaseRef = useRef<SituationalSpeakingPhase>('intro')

  const currentProblem = session.problems[Math.min(roundIndex, session.problems.length - 1)]
  const selectedChoice =
    currentProblem.choices.find((choice) => choice.id === selectedChoiceId) ?? null
  const remainingCount = phase === 'done' ? 0 : Math.max(session.problems.length - roundIndex, 0)

  const clearTimers = () => {
    if (roundTimeoutRef.current) clearTimeout(roundTimeoutRef.current)
    if (selectedHoldTimeoutRef.current) clearTimeout(selectedHoldTimeoutRef.current)
    roundTimeoutRef.current = null
    selectedHoldTimeoutRef.current = null
  }

  const advanceRound = () => {
    if (roundIndex >= session.problems.length - 1) {
      saveAssignedTrainingGameResults('language', resultHistoryRef.current)
      setPhase('done')
      return
    }

    const nextRoundIndex = roundIndex + 1
    setSelectedChoiceId(null)
    setRoundIndex(nextRoundIndex)
    roundSettledRef.current = false
    roundStartedAtRef.current = Date.now()
    roundTimeoutRef.current = setTimeout(() => {
      completeRound()
    }, session.problems[nextRoundIndex].answerTimeMs)
  }

  const completeRound = (choice?: SituationalSpeakingChoice) => {
    if (phaseRef.current !== 'playing' || roundSettledRef.current) return

    roundSettledRef.current = true
    clearTimers()
    resultHistoryRef.current = [
      ...resultHistoryRef.current,
      toSituationalProblemResult({
        choice: choice ?? null,
        problem: currentProblem,
        questionStartedAt: roundStartedAtRef.current,
        trialIndex: resultHistoryRef.current.length,
      }),
    ]

    if (choice) {
      setSelectedChoiceId(choice.id)
      selectedHoldTimeoutRef.current = setTimeout(advanceRound, SELECTED_HOLD_MS)
      return
    }

    advanceRound()
  }

  const startGame = () => {
    clearTimers()
    resultHistoryRef.current = []
    saveAssignedTrainingGameResults('language', [])
    setRoundIndex(0)
    setSelectedChoiceId(null)
    roundSettledRef.current = false
    roundStartedAtRef.current = Date.now()
    phaseRef.current = 'playing'
    setPhase('playing')
    roundTimeoutRef.current = setTimeout(() => {
      completeRound()
    }, session.problems[0].answerTimeMs)
  }

  useEffect(() => clearTimers, [])

  useEffect(() => {
    phaseRef.current = phase

    if (phase === 'done') {
      saveAssignedTrainingGameResults('language', resultHistoryRef.current)
    }
  }, [phase])

  return {
    choices: currentProblem.choices,
    completeRound,
    currentProblem,
    phase,
    remainingCount,
    selectedChoice,
    selectedChoiceId,
    startGame,
    totalTimeLimitMs: session.totalTimeLimitMs,
  }
}

function readSituationalSession(): SituationalSession {
  try {
    const payloadLevels = getPayloadLevels(getBackendTrainingGameLevels('language'), 'SOCIAL_SKILL')
    let totalSessionSeconds = 0
    const problems = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
      const context = `SOCIAL_SKILL.levels[${levelIndex}].payload`
      const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel
      const answerTimeMs = requirePositiveNumber(payload, 'answerTimeMs', context)
      const levelTotalSessionTime = optionalNumber(payload, 'totalSessionTime')
      const questions = requireArray(payload.questions, `${context}.questions`)

      totalSessionSeconds = Math.max(totalSessionSeconds, levelTotalSessionTime ?? 0)

      return questions.map((question, index) =>
        toSituationalProblem(
          question,
          { answerTimeMs, difficultyLevel },
          `${context}.questions[${index}]`,
        ),
      )
    })

    if (problems.length > 0) {
      return {
        problems,
        totalTimeLimitMs:
          totalSessionSeconds > 0
            ? totalSessionSeconds * 1000
            : problems.reduce((sum, problem) => sum + problem.answerTimeMs, 0),
      }
    }
  } catch (error) {
    console.warn('[student-web] falling back to local SOCIAL_SKILL questions', error)
  }

  return {
    problems: [
      {
        answerTimeMs: 10000,
        audioUrl: '',
        choices: [
          { id: 'option-1', kind: 'correct', text: '도와줄까?' },
          { id: 'option-2', kind: 'offTopic', text: '나는 집에 갈래.' },
          { id: 'option-3', kind: 'hurtful', text: '네가 잘못했어.' },
        ],
        contextImageUrl: languageAssets.situationalSpeaking.animalCast,
        correctChoiceId: 'option-1',
        id: 'local-social-1',
        level: 1,
        situation: '친구가 물건을 떨어뜨렸어요. 뭐라고 말하면 좋을까요?',
      },
    ],
    totalTimeLimitMs: 10000,
  }
}

function toSituationalProblem(
  question: unknown,
  config: {
    answerTimeMs: number
    difficultyLevel: number
  },
  context: string,
): SituationalSpeakingProblem {
  const backendQuestion = requireRecord(question, context)
  const questionId = requireString(backendQuestion, 'questionId', context)
  const contextImageUrl = optionalString(backendQuestion, 'contextImageUrl') ?? languageAssets.situationalSpeaking.animalCast
  const options = requireArray(backendQuestion.options, `${context}.options`)
    .map((option, index) => toSituationalChoice(option, `${context}.options[${index}]`, index))
  const answer = options.find((choice) => choice.kind === 'correct')

  if (!answer) {
    throw new Error(`${context}.options: expected correct answer.`)
  }

  return {
    answerTimeMs: config.answerTimeMs,
    audioUrl: optionalString(backendQuestion, 'audioUrl') ?? '',
    choices: options,
    contextImageUrl,
    correctChoiceId: answer.id,
    id: questionId,
    level: requireDifficultyLevel(config.difficultyLevel, [1, 2, 3, 4, 5] as const, 'SOCIAL_SKILL.difficultyLevel'),
    situation: optionalString(backendQuestion, 'question') ?? '알맞은 대답을 골라주세요.',
  }
}

function toSituationalChoice(
  option: unknown,
  context: string,
  optionIndex: number,
): SituationalSpeakingChoice {
  const backendOption = requireRecord(option, context)
  const optionOrder = optionalNumber(backendOption, 'optionOrder') ?? optionIndex + 1
  const optionId = optionalNumber(backendOption, 'optionId')
  const isAnswer = requireBoolean(backendOption, 'isAnswer', context)

  return {
    id: optionId ? String(optionId) : `option-${optionOrder}`,
    kind: isAnswer ? 'correct' : toChoiceKind(requireString(backendOption, 'type', context)),
    text: requireString(backendOption, 'optionText', context),
  }
}

function toChoiceKind(value: string): SituationalChoiceKind {
  if (value === 'CORRECT') return 'correct'
  if (value === 'WEIRD') return 'offTopic'
  if (value === 'HOSTILE') return 'hurtful'

  throw new Error(`SOCIAL_SKILL.choice.type: unsupported type ${value}.`)
}

function toSituationalProblemResult({
  choice,
  problem,
  questionStartedAt,
  trialIndex,
}: {
  choice: SituationalSpeakingChoice | null
  problem: SituationalSpeakingProblem
  questionStartedAt: number | null
  trialIndex: number
}): GameProblemResult {
  const submittedAt = Date.now()

  return {
    answerChangeCount: 0,
    durationMs: submittedAt - (questionStartedAt ?? submittedAt),
    isCorrect: choice?.id === problem.correctChoiceId,
    orderNo: trialIndex + 1,
    presentedPayload: JSON.stringify({
      choices: problem.choices,
      questionId: problem.id,
      situation: problem.situation,
    }),
    problemId: toNullableProblemId(problem.id),
    resultPayload: {
      audioUrl: problem.audioUrl,
      choiceKind: choice?.kind ?? null,
      contextImageUrl: problem.contextImageUrl,
      correctChoiceId: problem.correctChoiceId,
      difficultyLevel: problem.level,
      questionId: problem.id,
      selectedChoiceId: choice?.id ?? null,
      trialIndex: trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: choice?.id ?? 'NONE',
  }
}
