import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, type ImageSourcePropType } from 'react-native';

import candyFluffImage from '@/assets/images/n-back/candy-fluff.png';
import churrosImage from '@/assets/images/n-back/churros.png';
import popcornImage from '@/assets/images/n-back/popcorn.png';
import snackBoothBackgroundImage from '@/assets/images/n-back/snack-booth-background.png';
import {
  getPayloadLevels,
  requireArray,
  requireBoolean,
  requireDifficultyLevel,
  requireNumber,
  requirePositiveNumber,
  requireRecord,
} from '@/src/features/session-flow/model/backendPayload';
import { createResultTiming } from '@/src/features/session-flow/model/resultTiming';
import {
  getAssignedBackendTrainingGame,
  getBackendTrainingGameLevels,
  getTrainingFlowState,
  saveAssignedTrainingGameResults,
  setActiveAttentionResultOrderNo,
} from '@/src/features/session-flow/model/store';
import { useTotalTimeLimit } from '@/src/features/session-flow/model/useTotalTimeLimit';
import type {
  GameLayoutTimerStatePair,
  GameProblemResult,
} from '@/src/features/session-flow/types';

import type { NBackPhase, NBackSession, NBackTrial, NBackTrialResult } from './types';

const BLANK_DURATION_MS = 1000;
const LOCAL_SNACK_IMAGES = [
  candyFluffImage,
  churrosImage,
  popcornImage,
] as const satisfies readonly ImageSourcePropType[];

export type UseNBackPlayResult = {
  currentBackLevel: number;
  currentSnack: ImageSourcePropType | null;
  hasSubmittedResponse: boolean;
  introSnackImages: readonly ImageSourcePropType[];
  isSessionComplete: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  phase: NBackPhase;
  recordResponse: () => void;
  remainingQuestionCount: number;
  snackScale: Animated.Value;
  startGame: () => void;
  backgroundImage: ImageSourcePropType;
};

export function useNBackPlay(): UseNBackPlayResult {
  const session = useMemo(() => readBackendNBackSession(), []);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [phase, setPhase] = useState<NBackPhase>('intro');
  const [currentResult, setCurrentResult] = useState<NBackTrialResult | null>(null);
  const resultHistoryRef = useRef<NBackTrialResult[]>([]);
  const backendResultHistoryRef = useRef<GameProblemResult[]>([]);
  const currentResultRef = useRef<NBackTrialResult | null>(null);
  const shownAtRef = useRef<number | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const [snackScale] = useState(() => new Animated.Value(1));

  const currentTrial = session.problems[currentIndex] ?? null;
  const currentBackLevel = currentTrial?.backLevel ?? session.problems[0]?.backLevel ?? 1;
  const currentSnack = currentTrial ? getSnackSource(session, currentTrial) : null;
  const introSnackImages = useMemo(
    () => LOCAL_SNACK_IMAGES,
    [],
  );
  const hasSubmittedResponse = currentResult !== null;
  const isSessionComplete = phase === 'finished';
  const remainingQuestionCount = isSessionComplete
    ? 0
    : Math.max(session.problemCount - currentIndex, 0);

  useEffect(() => {
    if (phase !== 'intro' && phase !== 'finished' && currentTrial) {
      setActiveAttentionResultOrderNo('memory', currentIndex + 1);
    } else {
      setActiveAttentionResultOrderNo('memory', null);
    }

    return () => setActiveAttentionResultOrderNo('memory', null);
  }, [currentIndex, currentTrial, phase]);

  const commitTrialResult = useCallback(
    (trialResult: NBackTrialResult, trial: NBackTrial, trialIndex: number) => {
      const submittedAt = Date.now();
      currentResultRef.current = trialResult;
      setCurrentResult(trialResult);
      resultHistoryRef.current.push(trialResult);
      backendResultHistoryRef.current.push(
        toNBackProblemResult({
          gameStartedAt: gameStartedAtRef.current,
          session,
          submittedAt,
          trial,
          trialIndex,
          trialResult,
          trialStartedAt: shownAtRef.current,
        }),
      );
    },
    [session],
  );

  useEffect(() => {
    if (phase === 'intro' || phase === 'finished' || !currentTrial) {
      return;
    }

    if (phase === 'show') {
      shownAtRef.current = Date.now();

      const showTimer = setTimeout(() => {
        if (!currentResultRef.current) {
          const trialResult = buildNBackTrialResult({
            reactionTimeMs: null,
            response: false,
            sessionId: session.session_id,
            trial: currentTrial,
            trialIndex: currentIndex,
          });

          commitTrialResult(trialResult, currentTrial, currentIndex);
        }

        setPhase('blank');
      }, currentTrial.answerTimeMs ?? session.answerTimeMs);

      return () => clearTimeout(showTimer);
    }

    const blankTimer = setTimeout(() => {
      if (currentIndex >= session.problemCount - 1) {
        setPhase('finished');
        return;
      }

      setCurrentIndex((prev) => prev + 1);
      setCurrentResult(null);
      currentResultRef.current = null;
      setPhase('show');
    }, BLANK_DURATION_MS);

    return () => clearTimeout(blankTimer);
  }, [
    currentIndex,
    currentResult,
    currentTrial,
    commitTrialResult,
    phase,
    session.problemCount,
    session.session_id,
  ]);

  useEffect(() => {
    Animated.spring(snackScale, {
      damping: hasSubmittedResponse ? 8 : 14,
      mass: 0.9,
      stiffness: hasSubmittedResponse ? 260 : 220,
      toValue: hasSubmittedResponse ? 1.12 : 1,
      useNativeDriver: true,
      velocity: hasSubmittedResponse ? 1.8 : 0,
    }).start();
  }, [hasSubmittedResponse, snackScale]);

  useEffect(() => {
    if (phase !== 'finished') {
      return;
    }

    saveAssignedTrainingGameResults('memory', backendResultHistoryRef.current);
  }, [phase]);

  const recordResponse = () => {
    if (phase !== 'show' || currentResultRef.current || !currentTrial) {
      return;
    }

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const startedAt = shownAtRef.current ?? Date.now();
    const reactionTimeMs = Date.now() - startedAt;
    const trialResult = buildNBackTrialResult({
      reactionTimeMs,
      response: true,
      sessionId: session.session_id,
      trial: currentTrial,
      trialIndex: currentIndex,
    });

    commitTrialResult(trialResult, currentTrial, currentIndex);
  };

  const finishSessionDueToTime = () => {
    if (phase === 'intro' || phase === 'finished') {
      return;
    }

    if (phase === 'show' && currentTrial && !currentResultRef.current) {
      const trialResult = buildNBackTrialResult({
        reactionTimeMs: null,
        response: false,
        sessionId: session.session_id,
        trial: currentTrial,
        trialIndex: currentIndex,
      });

      commitTrialResult(trialResult, currentTrial, currentIndex);
    }

    setPhase('finished');
  };

  useTotalTimeLimit({
    durationMs: session.totalTimeLimitMs,
    isRunning: phase !== 'intro' && phase !== 'finished',
    onExpire: finishSessionDueToTime,
    resetKey: 'n-back-session',
  });

  const startGame = () => {
    setCurrentIndex(0);
    setCurrentResult(null);
    currentResultRef.current = null;
    resultHistoryRef.current = [];
    backendResultHistoryRef.current = [];
    saveAssignedTrainingGameResults('memory', []);
    shownAtRef.current = null;
    gameStartedAtRef.current = Date.now();
    setPhase('show');
  };

  return {
    currentBackLevel,
    currentSnack,
    hasSubmittedResponse,
    introSnackImages,
    isSessionComplete,
    layoutTimer: {
      question: {
        durationMs: session.totalTimeLimitMs,
        isRunning: phase !== 'intro' && phase !== 'finished',
        resetKey: 'n-back-session',
      },
      total: {
        durationMs: session.totalTimeLimitMs,
        isRunning: phase !== 'intro' && phase !== 'finished',
        resetKey: 'n-back-session',
      },
    },
    phase,
    recordResponse,
    remainingQuestionCount,
    snackScale,
    startGame,
    backgroundImage: snackBoothBackgroundImage,
  };
}

function toNBackProblemResult({
  gameStartedAt,
  session,
  submittedAt,
  trial,
  trialIndex,
  trialResult,
  trialStartedAt,
}: {
  gameStartedAt: number | null;
  session: NBackSession;
  submittedAt: number;
  trial: NBackTrial;
  trialIndex: number;
  trialResult: NBackTrialResult;
  trialStartedAt: number | null;
}): GameProblemResult {
  return {
    answerChangeCount: 0,
    durationMs: trialResult.reaction_time_ms ?? trial.answerTimeMs ?? session.answerTimeMs,
    isCorrect: trialResult.is_correct,
    orderNo: trialIndex + 1,
    presentedPayload: JSON.stringify(trial),
    problemId: null,
    resultPayload: {
      assetId: trial.assetId,
      assetIndex: trial.assetIndex,
      backLevel: trial.backLevel,
      difficultyLevel: trial.difficultyLevel,
      isTarget: trial.isTarget,
      outcome: trialResult.outcome,
      reactionTimeMs: trialResult.reaction_time_ms,
      response: trialResult.response,
      trialIndex: trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: trialResult.response ? 'TAP' : 'NONE',
    ...createResultTiming({
      gameStartedAt,
      submittedAt,
      trialStartedAt,
    }),
  };
}

function readBackendNBackSession(): NBackSession {
  const payloadLevels = getPayloadLevels(getBackendTrainingGameLevels('memory'), 'N_BACK');
  const firstPayload = payloadLevels[0].payload;
  const problems = payloadLevels.flatMap(({ payload }, levelIndex) => {
    const context = `N_BACK.levels[${levelIndex}].payload`;
    const answerTimeMs = requirePositiveNumber(payload, 'answerTimeMs', context);
    const difficultyLevel = readDifficultyLevel(payload.difficultyLevel);
    const questions = requireArray(payload.questions, `${context}.questions`);

    return questions.map((question, index) =>
      toNBackTrial(question, answerTimeMs, difficultyLevel, `${context}.questions[${index}]`),
    );
  });

  if (problems.length === 0) {
    throw new Error('N_BACK: backend questions are empty.');
  }

  return {
    answerTimeMs: requirePositiveNumber(firstPayload, 'answerTimeMs', 'N_BACK.levels[0].payload'),
    checkPer: requireNumber(firstPayload, 'checkPer', 'N_BACK.levels[0].payload'),
    difficultyLevel: readDifficultyLevel(firstPayload.difficultyLevel),
    node_types: LOCAL_SNACK_IMAGES.length,
    problemCount: problems.length,
    totalTimeLimitMs: problems.reduce(
      (sum, problem) => sum + (problem.answerTimeMs ?? 0) + BLANK_DURATION_MS,
      0,
    ),
    problems,
    session_id: readBackendNBackSessionId(firstPayload),
  };
}

function readBackendNBackSessionId(firstPayload: Record<string, unknown>) {
  const sessionId = firstPayload.sessionId;

  if (typeof sessionId === 'number' && Number.isFinite(sessionId)) {
    return String(sessionId);
  }

  if (typeof sessionId === 'string' && sessionId.length > 0) {
    return sessionId;
  }

  const trainingFlow = getTrainingFlowState();
  const backendGame = getAssignedBackendTrainingGame('memory');

  if (trainingFlow && backendGame) {
    return `${trainingFlow.trainingSessionId}-${backendGame.sessionGameId}`;
  }

  return 'n-back-v1-session';
}

function toNBackTrial(
  question: unknown,
  answerTimeMs: number,
  difficultyLevel: NBackSession['difficultyLevel'],
  context: string,
): NBackTrial {
  const backendQuestion = requireRecord(question, context);

  return {
    answerTimeMs,
    assetId: requireNumber(backendQuestion, 'assetId', context),
    assetIndex: requireNumber(backendQuestion, 'assetIndex', context),
    backLevel: requireNumber(backendQuestion, 'backLevel', context),
    difficultyLevel,
    isTarget: requireBoolean(backendQuestion, 'isTarget', context),
  };
}

function getSnackSource(session: NBackSession, trial: NBackTrial) {
  const assetUri = LOCAL_SNACK_IMAGES[trial.assetIndex % LOCAL_SNACK_IMAGES.length];

  if (!assetUri) {
    throw new Error('N_BACK: local snack assets are empty.');
  }

  return assetUri;
}

function readDifficultyLevel(value: unknown): NBackSession['difficultyLevel'] {
  return requireDifficultyLevel(value, [1, 2, 3] as const, 'N_BACK.difficultyLevel');
}

function buildNBackTrialResult(params: {
  reactionTimeMs: number | null;
  response: boolean;
  sessionId: string;
  trialIndex: number;
  trial: NBackTrial;
}): NBackTrialResult {
  const { reactionTimeMs, response, sessionId, trial, trialIndex } = params;
  const outcome = trial.isTarget
    ? response
      ? 'hit'
      : 'omission_error'
    : response
      ? 'commission_error'
      : 'correct_rejection';

  return {
    is_correct: outcome === 'hit' || outcome === 'correct_rejection',
    outcome,
    reaction_time_ms: reactionTimeMs,
    response,
    session_id: sessionId,
    trial_index: trialIndex,
  };
}
