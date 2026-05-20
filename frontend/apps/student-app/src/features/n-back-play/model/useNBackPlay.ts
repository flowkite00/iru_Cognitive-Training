import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, type ImageSourcePropType } from 'react-native';

import candyFluffImage from '@/assets/images/n-back/candy-fluff.png';
import churrosImage from '@/assets/images/n-back/churros.png';
import popcornImage from '@/assets/images/n-back/popcorn.png';
import snackBoothBackgroundImage from '@/assets/images/n-back/snack-booth-background.png';
import {
  getPayloadLevels,
  requireArray,
  requireBoolean,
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

import {
  getNBackGuideBackLevel,
  getNBackGuideBackLevelFromBackLevel,
  toNBackDifficultyLevel,
  type NBackGuideBackLevel,
} from './difficulty';
import type { NBackPhase, NBackSession, NBackTrial, NBackTrialResult } from './types';
import type { NBackDifficultyLevel } from './types';

const BLANK_DURATION_MS = 1000;
const LOCAL_SNACK_IMAGES = [
  candyFluffImage,
  churrosImage,
  popcornImage,
] as const satisfies readonly ImageSourcePropType[];

export type UseNBackPlayResult = {
  canRecordResponse: boolean;
  currentBackLevel: number;
  currentSnack: ImageSourcePropType | null;
  hasSubmittedResponse: boolean;
  introBackLevel: NBackGuideBackLevel;
  introDifficultyLevel: NBackDifficultyLevel;
  introSnackImages: readonly ImageSourcePropType[];
  isPaused: boolean;
  isSessionComplete: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  phase: NBackPhase;
  pauseGame: () => void;
  recordResponse: () => void;
  remainingQuestionCount: number;
  resumeGame: () => void;
  snackScale: Animated.Value;
  skipGame: () => void;
  startGame: () => void;
  backgroundImage: ImageSourcePropType;
};

export function useNBackPlay(): UseNBackPlayResult {
  const session = useMemo(() => readBackendNBackSession(), []);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [phase, setPhase] = useState<NBackPhase>('intro');
  const [isPaused, setIsPaused] = useState(false);
  const [sessionRunId, setSessionRunId] = useState(0);
  const [currentResult, setCurrentResult] = useState<NBackTrialResult | null>(null);
  const resultHistoryRef = useRef<NBackTrialResult[]>([]);
  const backendResultHistoryRef = useRef<GameProblemResult[]>([]);
  const currentResultRef = useRef<NBackTrialResult | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const isPausedRef = useRef(false);
  const phaseRef = useRef<NBackPhase>('intro');
  const showElapsedMsRef = useRef(0);
  const showRunStartedAtRef = useRef<number | null>(null);
  const showTrialIndexRef = useRef<number | null>(null);
  const showWallStartedAtRef = useRef<number | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timeoutRemainingMsRef = useRef<number | null>(null);
  const timeoutStartedAtRef = useRef<number | null>(null);
  const pausedPhaseRef = useRef<NBackPhase | null>(null);
  const [snackScale] = useState(() => new Animated.Value(1));

  const currentTrial = session.problems[currentIndex] ?? null;
  const currentBackLevel = currentTrial?.backLevel ?? session.problems[0]?.backLevel ?? 1;
  const introDifficultyLevel = session.difficultyLevel;
  const introBackLevel =
    getNBackGuideBackLevelFromBackLevel(session.problems.find((problem) => problem.scored)?.backLevel) ??
    getNBackGuideBackLevel(introDifficultyLevel);
  const currentSnack = currentTrial ? getSnackSource(session, currentTrial) : null;
  const introSnackImages = useMemo(
    () => LOCAL_SNACK_IMAGES,
    [],
  );
  const hasSubmittedResponse = currentResult !== null;
  const canRecordResponse = phase === 'show' && !isPaused && currentTrial?.scored === true && !hasSubmittedResponse;
  const isSessionComplete = phase === 'finished';
  const remainingQuestionCount = countUnsubmittedScoredTrialsFrom({
    currentIndex,
    currentResult,
    isSessionComplete,
    problems: session.problems,
  });

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    const resultOrderNo =
      currentTrial?.scored ? getScoredTrialOrder(session.problems, currentIndex) : null;

    if (!isPaused && phase !== 'intro' && phase !== 'finished' && resultOrderNo != null) {
      setActiveAttentionResultOrderNo('memory', resultOrderNo);
    } else {
      setActiveAttentionResultOrderNo('memory', null);
    }

    return () => setActiveAttentionResultOrderNo('memory', null);
  }, [currentIndex, currentTrial, isPaused, phase, session.problems]);

  const clearActiveTimeout = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    timeoutStartedAtRef.current = null;
  }, []);

  const resetScheduledStep = useCallback(() => {
    clearActiveTimeout();
    timeoutRemainingMsRef.current = null;
    pausedPhaseRef.current = null;
  }, [clearActiveTimeout]);

  const scheduleStep = useCallback((
    ownerPhase: NBackPhase,
    durationMs: number,
    callback: () => void,
  ) => {
    const normalizedDurationMs = Math.max(durationMs, 0);

    clearActiveTimeout();
    pausedPhaseRef.current = null;
    timeoutRemainingMsRef.current = normalizedDurationMs;
    timeoutStartedAtRef.current = Date.now();

    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;
      timeoutStartedAtRef.current = null;
      timeoutRemainingMsRef.current = null;
      if (pausedPhaseRef.current === ownerPhase) {
        pausedPhaseRef.current = null;
      }
      callback();
    }, normalizedDurationMs);
  }, [clearActiveTimeout]);

  const getShowElapsedMs = useCallback((now = Date.now()) => {
    return (
      showElapsedMsRef.current +
      (showRunStartedAtRef.current == null ? 0 : now - showRunStartedAtRef.current)
    );
  }, []);

  const pauseGame = useCallback(() => {
    const currentPhase = phaseRef.current;

    if (isPausedRef.current || currentPhase === 'intro' || currentPhase === 'finished') {
      return;
    }

    const now = Date.now();

    if (timeoutRef.current) {
      const elapsedMs =
        timeoutStartedAtRef.current == null ? 0 : now - timeoutStartedAtRef.current;
      timeoutRemainingMsRef.current = Math.max(
        (timeoutRemainingMsRef.current ?? 0) - elapsedMs,
        0,
      );
      pausedPhaseRef.current = currentPhase;
    }

    clearActiveTimeout();

    if (
      currentPhase === 'show' &&
      !currentResultRef.current &&
      showRunStartedAtRef.current != null
    ) {
      showElapsedMsRef.current += now - showRunStartedAtRef.current;
      showRunStartedAtRef.current = null;
    }

    isPausedRef.current = true;
    setIsPaused(true);
  }, [clearActiveTimeout]);

  const resumeGame = useCallback(() => {
    const currentPhase = phaseRef.current;

    if (currentPhase === 'intro' || currentPhase === 'finished') {
      return;
    }

    isPausedRef.current = false;
    setIsPaused(false);
  }, []);

  const commitTrialResult = useCallback(
    (
      trialResult: NBackTrialResult,
      trial: NBackTrial,
      trialIndex: number,
      timing?: { durationMs: number; submittedAt: number; trialStartedAt?: number | null },
    ) => {
      const submittedAt = timing?.submittedAt ?? Date.now();
      const resultOrderNo = getScoredTrialOrder(session.problems, trialIndex);

      if (resultOrderNo == null) {
        return;
      }

      currentResultRef.current = trialResult;
      setCurrentResult(trialResult);
      resultHistoryRef.current.push(trialResult);
      backendResultHistoryRef.current.push(
        toNBackProblemResult({
          durationMs: timing?.durationMs,
          gameStartedAt: gameStartedAtRef.current,
          session,
          submittedAt,
          trial,
          resultOrderNo,
          trialResult,
          trialStartedAt: timing?.trialStartedAt ?? showWallStartedAtRef.current,
        }),
      );
    },
    [session],
  );

  useEffect(() => {
    clearActiveTimeout();

    if (isPaused || phase === 'intro' || phase === 'finished' || !currentTrial) {
      return;
    }

    const getPhaseDuration = (defaultDurationMs: number) =>
      pausedPhaseRef.current === phase
        ? timeoutRemainingMsRef.current ?? defaultDurationMs
        : defaultDurationMs;

    if (phase === 'show') {
      if (showTrialIndexRef.current !== currentIndex) {
        showTrialIndexRef.current = currentIndex;
        showElapsedMsRef.current = 0;
        showWallStartedAtRef.current = Date.now();
      }

      if (!currentResultRef.current && showRunStartedAtRef.current == null) {
        showRunStartedAtRef.current = Date.now();
      }

      scheduleStep('show', getPhaseDuration(currentTrial.answerTimeMs ?? session.answerTimeMs), () => {
        if (!currentTrial.scored) {
          showRunStartedAtRef.current = null;
          setPhase('blank');
          return;
        }

        if (!currentResultRef.current) {
          const submittedAt = Date.now();
          const durationMs = currentTrial.answerTimeMs ?? session.answerTimeMs;
          const resultOrderNo = getScoredTrialOrder(session.problems, currentIndex) ?? 1;
          const trialResult = buildNBackTrialResult({
            reactionTimeMs: null,
            response: false,
            sessionId: session.session_id,
            trial: currentTrial,
            trialIndex: resultOrderNo - 1,
          });

          commitTrialResult(trialResult, currentTrial, currentIndex, {
            durationMs,
            submittedAt,
            trialStartedAt: showWallStartedAtRef.current,
          });
        }

        showRunStartedAtRef.current = null;
        setPhase('blank');
      });

      return clearActiveTimeout;
    }

    showRunStartedAtRef.current = null;
    scheduleStep('blank', getPhaseDuration(BLANK_DURATION_MS), () => {
      if (currentIndex >= session.problems.length - 1) {
        setPhase('finished');
        return;
      }

      setCurrentIndex((prev) => prev + 1);
      setCurrentResult(null);
      currentResultRef.current = null;
      setPhase('show');
    });

    return clearActiveTimeout;
  }, [
    clearActiveTimeout,
    currentIndex,
    currentTrial,
    commitTrialResult,
    isPaused,
    phase,
    scheduleStep,
    session.answerTimeMs,
    session.problems,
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
    if (isPaused || phase !== 'show' || currentResultRef.current || !currentTrial || !currentTrial.scored) {
      return;
    }

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const submittedAt = Date.now();
    const reactionTimeMs = getShowElapsedMs(submittedAt);
    const resultOrderNo = getScoredTrialOrder(session.problems, currentIndex) ?? 1;
    showRunStartedAtRef.current = null;
    const trialResult = buildNBackTrialResult({
      reactionTimeMs,
      response: true,
      sessionId: session.session_id,
      trial: currentTrial,
      trialIndex: resultOrderNo - 1,
    });

    commitTrialResult(trialResult, currentTrial, currentIndex, {
      durationMs: reactionTimeMs,
      submittedAt,
    });
  };

  const finishSessionDueToTime = () => {
    if (isPaused || phase === 'intro' || phase === 'finished') {
      return;
    }

    if (phase === 'show' && currentTrial?.scored && !currentResultRef.current) {
      const submittedAt = Date.now();
      const durationMs = Math.max(getShowElapsedMs(submittedAt), 0);
      const resultOrderNo = getScoredTrialOrder(session.problems, currentIndex) ?? 1;
      const trialResult = buildNBackTrialResult({
        reactionTimeMs: null,
        response: false,
        sessionId: session.session_id,
        trial: currentTrial,
        trialIndex: resultOrderNo - 1,
      });

      commitTrialResult(trialResult, currentTrial, currentIndex, {
        durationMs,
        submittedAt,
        trialStartedAt: showWallStartedAtRef.current,
      });
    }

    setPhase('finished');
  };

  const skipGame = () => {
    if (phase === 'intro' || phase === 'finished') {
      return;
    }

    resetScheduledStep();
    showRunStartedAtRef.current = null;
    const submittedAt = Date.now();

    session.problems.forEach((trial, trialIndex) => {
      const resultOrderNo = getScoredTrialOrder(session.problems, trialIndex);

      if (resultOrderNo == null) {
        return;
      }

      const alreadyRecorded = backendResultHistoryRef.current.some(
        (result) => result.orderNo === resultOrderNo,
      );

      if (alreadyRecorded) {
        return;
      }

      const trialResult = buildNBackTrialResult({
        reactionTimeMs: null,
        response: false,
        sessionId: session.session_id,
        trial,
        trialIndex: resultOrderNo - 1,
      });

      backendResultHistoryRef.current.push(
        toNBackProblemResult({
          durationMs: trialIndex === currentIndex ? Math.max(getShowElapsedMs(submittedAt), 0) : 0,
          gameStartedAt: gameStartedAtRef.current,
          session,
          submittedAt,
          trial,
          resultOrderNo,
          trialResult: {
            ...trialResult,
            is_correct: false,
          },
          trialStartedAt: trialIndex === currentIndex ? showWallStartedAtRef.current : submittedAt,
        }),
      );
    });

    saveAssignedTrainingGameResults('memory', backendResultHistoryRef.current);
    setIsPaused(false);
    setPhase('finished');
  };

  useTotalTimeLimit({
    durationMs: session.totalTimeLimitMs,
    isRunning: !isPaused && phase !== 'intro' && phase !== 'finished',
    onExpire: finishSessionDueToTime,
    preserveRemainingOnStop: true,
    resetKey: `n-back-session-${sessionRunId}`,
  });

  const startGame = () => {
    resetScheduledStep();
    setIsPaused(false);
    setSessionRunId((currentRunId) => currentRunId + 1);
    setCurrentIndex(0);
    setCurrentResult(null);
    currentResultRef.current = null;
    resultHistoryRef.current = [];
    backendResultHistoryRef.current = [];
    saveAssignedTrainingGameResults('memory', []);
    showElapsedMsRef.current = 0;
    showRunStartedAtRef.current = null;
    showTrialIndexRef.current = null;
    showWallStartedAtRef.current = null;
    gameStartedAtRef.current = Date.now();
    setPhase('show');
  };

  useEffect(() => {
    if (phase === 'intro' || phase === 'finished') {
      resetScheduledStep();
      showRunStartedAtRef.current = null;
    }
  }, [phase, resetScheduledStep]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState !== 'active') {
        pauseGame();
      }
    });
    const blurSubscription = AppState.addEventListener('blur', pauseGame);

    return () => {
      subscription.remove();
      blurSubscription.remove();
    };
  }, [pauseGame]);

  return {
    canRecordResponse,
    currentBackLevel,
    currentSnack,
    hasSubmittedResponse,
    introBackLevel,
    introDifficultyLevel,
    introSnackImages,
    isPaused,
    isSessionComplete,
    layoutTimer: {
      question: {
        durationMs: session.totalTimeLimitMs,
        isRunning: !isPaused && phase !== 'intro' && phase !== 'finished',
        resetKey: `n-back-session-${sessionRunId}`,
      },
      total: {
        durationMs: session.totalTimeLimitMs,
        isRunning: !isPaused && phase !== 'intro' && phase !== 'finished',
        resetKey: `n-back-session-${sessionRunId}`,
      },
    },
    phase,
    pauseGame,
    recordResponse,
    remainingQuestionCount,
    resumeGame,
    snackScale,
    skipGame,
    startGame,
    backgroundImage: snackBoothBackgroundImage,
  };
}

function toNBackProblemResult({
  durationMs,
  gameStartedAt,
  session,
  submittedAt,
  trial,
  resultOrderNo,
  trialResult,
  trialStartedAt,
}: {
  durationMs?: number;
  gameStartedAt: number | null;
  session: NBackSession;
  submittedAt: number;
  trial: NBackTrial;
  resultOrderNo: number;
  trialResult: NBackTrialResult;
  trialStartedAt: number | null;
}): GameProblemResult {
  return {
    answerChangeCount: 0,
    durationMs: durationMs ?? trialResult.reaction_time_ms ?? trial.answerTimeMs ?? session.answerTimeMs,
    isCorrect: trialResult.is_correct,
    orderNo: resultOrderNo,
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
      scored: trial.scored,
      trialIndex: resultOrderNo,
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
  const firstPayloadLevel = payloadLevels[0];
  const firstPayload = firstPayloadLevel.payload;
  const firstDifficultyLevel = readDifficultyLevel(
    firstPayload.difficultyLevel ?? firstPayloadLevel.level.difficultyLevel,
    'N_BACK.levels[0].difficultyLevel',
  );
  const problems = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
    const context = `N_BACK.levels[${levelIndex}].payload`;
    const answerTimeMs = requirePositiveNumber(payload, 'answerTimeMs', context);
    const difficultyLevel = readDifficultyLevel(
      payload.difficultyLevel ?? level.difficultyLevel,
      `${context}.difficultyLevel`,
    );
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
    difficultyLevel: firstDifficultyLevel,
    node_types: LOCAL_SNACK_IMAGES.length,
    problemCount: countScoredTrials(problems),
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
    scored: backendQuestion.scored !== false,
  };
}

function getSnackSource(session: NBackSession, trial: NBackTrial) {
  const assetUri = LOCAL_SNACK_IMAGES[trial.assetIndex % LOCAL_SNACK_IMAGES.length];

  if (!assetUri) {
    throw new Error('N_BACK: local snack assets are empty.');
  }

  return assetUri;
}

function readDifficultyLevel(value: unknown, context: string): NBackSession['difficultyLevel'] {
  const difficultyLevel = toNBackDifficultyLevel(value);

  if (difficultyLevel == null) {
    throw new Error(`${context}: expected one of 1, 2, 3.`);
  }

  return difficultyLevel;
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

function countScoredTrials(problems: readonly NBackTrial[]) {
  return problems.filter((problem) => problem.scored).length;
}

function countUnsubmittedScoredTrialsFrom({
  currentIndex,
  currentResult,
  isSessionComplete,
  problems,
}: {
  currentIndex: number;
  currentResult: NBackTrialResult | null;
  isSessionComplete: boolean;
  problems: readonly NBackTrial[];
}) {
  if (isSessionComplete) {
    return 0;
  }

  const currentProblem = problems[currentIndex];
  const submittedCurrentProblem =
    currentProblem?.scored === true && currentResult !== null;
  const remainingCount = problems.slice(currentIndex).filter((problem) => problem.scored).length;

  return submittedCurrentProblem ? Math.max(remainingCount - 1, 0) : remainingCount;
}

function getScoredTrialOrder(problems: readonly NBackTrial[], trialIndex: number) {
  const trial = problems[trialIndex];

  if (!trial?.scored) {
    return null;
  }

  return problems.slice(0, trialIndex + 1).filter((problem) => problem.scored).length;
}
