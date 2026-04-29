import { useEffect, useMemo, useRef, useState } from 'react'

import { memoryAssets } from '../../../../assets'
import type { GameProblemResult } from '../../../../shared/api/trainingSession'
import {
  getPayloadLevels,
  requireArray,
  requireBoolean,
  requireDifficultyLevel,
  requireNumber,
  requirePositiveNumber,
  requireRecord,
} from '../../../session-flow/model/backendPayload'
import {
  getAssignedBackendTrainingGame,
  getBackendTrainingGameLevels,
  getTrainingFlowState,
  saveAssignedTrainingGameResults,
} from '../../../session-flow/model/store'
import type { NBackSession, NBackTrial, NBackTrialResult, NBackPhase } from './types'

const BLANK_DURATION_MS = 650
const DEFAULT_ANSWER_TIME_MS = 1300

export function useNBackPlay() {
  const session = useMemo(() => readNBackSession(), [])
  const [phase, setPhase] = useState<NBackPhase>('intro')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [currentResult, setCurrentResult] = useState<NBackTrialResult | null>(null)
  const resultHistoryRef = useRef<GameProblemResult[]>([])
  const currentResultRef = useRef<NBackTrialResult | null>(null)
  const shownAtRef = useRef<number | null>(null)

  const currentTrial = session.problems[currentIndex] ?? null
  const currentSnack = currentTrial ? getSnackSource(currentTrial.assetIndex) : null
  const remainingCount = phase === 'finished' ? 0 : Math.max(session.problemCount - currentIndex, 0)
  const hasSubmittedResponse = currentResult !== null
  const introSnackImages = memoryAssets.nBack.snacks.slice(0, 3)
  const score = resultHistoryRef.current.filter((result) => result.isCorrect).length

  const commitTrialResult = (trial: NBackTrial, trialResult: NBackTrialResult) => {
    currentResultRef.current = trialResult
    setCurrentResult(trialResult)
    resultHistoryRef.current = [
      ...resultHistoryRef.current,
      toNBackProblemResult(session, trial, trialResult),
    ]
  }

  useEffect(() => {
    if (phase === 'intro' || phase === 'finished' || !currentTrial) return

    if (phase === 'show') {
      shownAtRef.current = performance.now()
      const showTimer = window.setTimeout(() => {
        if (!currentResultRef.current) {
          commitTrialResult(
            currentTrial,
            buildNBackTrialResult({
              reactionTimeMs: null,
              response: false,
              trial: currentTrial,
              trialIndex: currentIndex,
            }),
          )
        }
        setPhase('blank')
      }, currentTrial.answerTimeMs ?? session.answerTimeMs)

      return () => window.clearTimeout(showTimer)
    }

    const blankTimer = window.setTimeout(() => {
      if (currentIndex >= session.problemCount - 1) {
        setPhase('finished')
        return
      }

      setCurrentIndex((value) => value + 1)
      setCurrentResult(null)
      currentResultRef.current = null
      setPhase('show')
    }, BLANK_DURATION_MS)

    return () => window.clearTimeout(blankTimer)
  }, [currentIndex, currentTrial, phase, session.answerTimeMs, session.problemCount])

  useEffect(() => {
    if (phase === 'finished') {
      saveAssignedTrainingGameResults('memory', resultHistoryRef.current)
    }
  }, [phase])

  const recordResponse = () => {
    if (phase !== 'show' || currentResultRef.current || !currentTrial) return

    const trialResult = buildNBackTrialResult({
      reactionTimeMs: Math.round(performance.now() - (shownAtRef.current ?? performance.now())),
      response: true,
      trial: currentTrial,
      trialIndex: currentIndex,
    })

    commitTrialResult(currentTrial, trialResult)
  }

  const startGame = () => {
    setCurrentIndex(0)
    setCurrentResult(null)
    currentResultRef.current = null
    resultHistoryRef.current = []
    saveAssignedTrainingGameResults('memory', [])
    shownAtRef.current = null
    setPhase('show')
  }

  return {
    currentSnack,
    hasSubmittedResponse,
    introSnackImages,
    phase,
    recordResponse,
    remainingCount,
    score,
    startGame,
    storeImage: memoryAssets.nBack.store,
    totalCount: session.problemCount,
  }
}

function readNBackSession(): NBackSession {
  try {
    const payloadLevels = getPayloadLevels(getBackendTrainingGameLevels('memory'), 'N_BACK')
    const firstPayload = payloadLevels[0].payload
    const assetList = readAssetList(firstPayload)
    const problems = payloadLevels.flatMap(({ payload }, levelIndex) => {
      const context = `N_BACK.levels[${levelIndex}].payload`
      const answerTimeMs = requirePositiveNumber(payload, 'answerTimeMs', context)
      const questions = requireArray(payload.questions, `${context}.questions`)

      return questions.map((question, index) => toNBackTrial(question, answerTimeMs, `${context}.questions[${index}]`))
    })

    if (problems.length > 0) {
      return {
        answerTimeMs: requirePositiveNumber(firstPayload, 'answerTimeMs', 'N_BACK.levels[0].payload'),
        assetList,
        checkPer: requireNumber(firstPayload, 'checkPer', 'N_BACK.levels[0].payload'),
        difficultyLevel: requireDifficultyLevel(firstPayload.difficultyLevel, [1, 2, 3] as const, 'N_BACK.difficultyLevel'),
        problemCount: problems.length,
        problems,
        sessionId: readSessionId(firstPayload),
      }
    }
  } catch (error) {
    console.warn('[student-web] falling back to local N_BACK trials', error)
  }

  const snacks = memoryAssets.nBack.snacks
  return {
    answerTimeMs: DEFAULT_ANSWER_TIME_MS,
    assetList: [...snacks],
    checkPer: 1,
    difficultyLevel: 1,
    problemCount: snacks.length,
    problems: snacks.map((_, index) => ({
      answerTimeMs: DEFAULT_ANSWER_TIME_MS,
      assetId: index + 1,
      assetIndex: index,
      backLevel: 1,
      isTarget: index > 0 && snacks[index] === snacks[index - 1],
    })),
    sessionId: 'local-n-back',
  }
}

function toNBackTrial(question: unknown, answerTimeMs: number, context: string): NBackTrial {
  const backendQuestion = requireRecord(question, context)

  return {
    answerTimeMs,
    assetId: requireNumber(backendQuestion, 'assetId', context),
    assetIndex: requireNumber(backendQuestion, 'assetIndex', context),
    backLevel: requireNumber(backendQuestion, 'backLevel', context),
    isTarget: requireBoolean(backendQuestion, 'isTarget', context),
  }
}

function readAssetList(firstPayload: Record<string, unknown>) {
  return requireArray(firstPayload.assetList, 'N_BACK.levels[0].payload.assetList').map((asset, index) => {
    if (typeof asset !== 'string') {
      throw new Error(`N_BACK.assetList[${index}]: expected string.`)
    }

    return asset
  })
}

function readSessionId(firstPayload: Record<string, unknown>) {
  const sessionId = firstPayload.sessionId

  if (typeof sessionId === 'number' && Number.isFinite(sessionId)) return String(sessionId)
  if (typeof sessionId === 'string' && sessionId.length > 0) return sessionId

  const flowState = getTrainingFlowState()
  const backendGame = getAssignedBackendTrainingGame('memory')

  return flowState && backendGame
    ? `${flowState.trainingSessionId}-${backendGame.sessionGameId}`
    : 'n-back-session'
}

function buildNBackTrialResult({
  reactionTimeMs,
  response,
  trial,
  trialIndex,
}: {
  reactionTimeMs: number | null
  response: boolean
  trial: NBackTrial
  trialIndex: number
}): NBackTrialResult {
  const outcome = trial.isTarget
    ? response
      ? 'hit'
      : 'omission_error'
    : response
      ? 'commission_error'
      : 'correct_rejection'

  return {
    isCorrect: outcome === 'hit' || outcome === 'correct_rejection',
    outcome,
    reactionTimeMs,
    response,
    trialIndex,
  }
}

function toNBackProblemResult(
  session: NBackSession,
  trial: NBackTrial,
  result: NBackTrialResult,
): GameProblemResult {
  return {
    answerChangeCount: 0,
    durationMs: result.reactionTimeMs ?? trial.answerTimeMs ?? session.answerTimeMs,
    isCorrect: result.isCorrect,
    orderNo: result.trialIndex + 1,
    presentedPayload: JSON.stringify(trial),
    problemId: null,
    resultPayload: {
      assetId: trial.assetId,
      assetIndex: trial.assetIndex,
      backLevel: trial.backLevel,
      difficultyLevel: session.difficultyLevel,
      isTarget: trial.isTarget,
      outcome: result.outcome,
      reactionTimeMs: result.reactionTimeMs,
      response: result.response,
      sessionId: session.sessionId,
      trialIndex: result.trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: result.response ? 'TAP' : 'NONE',
  }
}

function getSnackSource(assetIndex: number) {
  return memoryAssets.nBack.snacks[assetIndex % memoryAssets.nBack.snacks.length]
}
