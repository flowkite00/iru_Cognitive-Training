import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  getPayloadLevels,
  optionalNumber,
  requireArray,
  requireBoolean,
  requirePositiveNumber,
  requireRecord,
} from '@/src/features/session-flow/model/backendPayload';
import { createResultTiming } from '@/src/features/session-flow/model/resultTiming';
import {
  getBackendTrainingGameLevels,
  saveAssignedTrainingGameResults,
  setActiveAttentionResultOrderNo,
} from '@/src/features/session-flow/model/store';
import type {
  GameLayoutTimerStatePair,
  GameProblemResult,
} from '@/src/features/session-flow/types';

import type { GoNoGoPhase, GoNoGoTrial } from './types';

const HIDE_ANIMATION_MS = 360;
const NEXT_TRIAL_DELAY_MS = 140;

export type UseGoNoGoPlayResult = {
  currentTrial: GoNoGoTrial | null;
  isPaused: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  phase: GoNoGoPhase;
  pauseGame: () => void;
  remainingCount: number;
  resumeGame: () => void;
  skipGame: () => void;
  startGame: () => void;
  stimulusLabel: string;
  handleStimulusPress: () => void;
};

export function useGoNoGoPlay(): UseGoNoGoPlayResult {
  const session = useMemo(() => readBackendGoNoGoSession(), []);
  const [phase, setPhase] = useState<GoNoGoPhase>('intro');
  const [isPaused, setIsPaused] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);
  const recordedTrialIndexesRef = useRef<Set<number>>(new Set());
  const isPausedRef = useRef(false);
  const phaseRef = useRef<GoNoGoPhase>('intro');
  const stimulusElapsedMsRef = useRef(0);
  const stimulusRunStartedAtRef = useRef<number | null>(null);
  const stimulusTrialIndexRef = useRef<number | null>(null);
  const stimulusWallStartedAtRef = useRef<number | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timeoutRemainingMsRef = useRef<number | null>(null);
  const timeoutStartedAtRef = useRef<number | null>(null);
  const pausedPhaseRef = useRef<GoNoGoPhase | null>(null);

  const currentTrial = session.trials[currentIndex] ?? null;
  const remainingCount =
    phase === 'done' ? 0 : Math.max(session.trials.length - currentIndex + 1, 0);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    if (!isPaused && phase !== 'intro' && phase !== 'done' && currentTrial) {
      setActiveAttentionResultOrderNo('attention', currentIndex + 1);
    } else {
      setActiveAttentionResultOrderNo('attention', null);
    }

    return () => setActiveAttentionResultOrderNo('attention', null);
  }, [currentIndex, currentTrial, isPaused, phase]);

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
    ownerPhase: GoNoGoPhase,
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

  const pauseGame = useCallback(() => {
    const currentPhase = phaseRef.current;

    if (isPausedRef.current || currentPhase === 'intro' || currentPhase === 'done') {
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

    if (currentPhase === 'stimulus' && stimulusRunStartedAtRef.current != null) {
      stimulusElapsedMsRef.current += now - stimulusRunStartedAtRef.current;
      stimulusRunStartedAtRef.current = null;
    }

    isPausedRef.current = true;
    setIsPaused(true);
  }, [clearActiveTimeout]);

  const resumeGame = useCallback(() => {
    const currentPhase = phaseRef.current;

    if (currentPhase === 'intro' || currentPhase === 'done') {
      return;
    }

    isPausedRef.current = false;
    setIsPaused(false);
  }, []);

  const getStimulusElapsedMs = useCallback((now = Date.now()) => {
    return (
      stimulusElapsedMsRef.current +
      (stimulusRunStartedAtRef.current == null
        ? 0
        : now - stimulusRunStartedAtRef.current)
    );
  }, []);

  const moveToNextTrial = useCallback(() => {
    setCurrentIndex((prevIndex) => {
      const nextIndex = prevIndex + 1;

      if (nextIndex >= session.trials.length) {
        resetScheduledStep();
        setIsPaused(false);
        setPhase('done');
        return prevIndex;
      }

      setPhase('fixation');
      return nextIndex;
    });
  }, [resetScheduledStep, session.trials.length]);

  const recordTrialResult = useCallback((response: boolean) => {
    if (!currentTrial) {
      return;
    }

    if (recordedTrialIndexesRef.current.has(currentIndex)) {
      return;
    }

    recordedTrialIndexesRef.current.add(currentIndex);

    const submittedAt = Date.now();
    const durationMs = response
      ? getStimulusElapsedMs(submittedAt)
      : currentTrial.stimulusMs ?? session.stimulusMs;
    const startedAt = stimulusWallStartedAtRef.current ?? submittedAt - durationMs;
    const reactionTimeMs = response ? durationMs : null;
    const isCorrect = currentTrial.stimulusType === 'GO' ? response : !response;
    const result: GameProblemResult = {
      answerChangeCount: 0,
      durationMs,
      isCorrect,
      orderNo: currentIndex + 1,
      presentedPayload: JSON.stringify(currentTrial),
      problemId: null,
      resultPayload: {
        difficultyLevel: currentTrial.difficultyLevel ?? null,
        reactionTimeMs,
        response,
        stimulusType: currentTrial.stimulusType,
        trialIndex: currentIndex + 1,
      },
      resultType: 'TRIAL',
      selectedAnswer: response ? 'TAP' : 'NONE',
      ...createResultTiming({
        submittedAt,
        trialStartedAt: startedAt,
      }),
    };

    resultHistoryRef.current = [...resultHistoryRef.current, result];
  }, [currentIndex, currentTrial, getStimulusElapsedMs, session.stimulusMs]);

  const startGame = useCallback(() => {
    resetScheduledStep();
    setIsPaused(false);
    setCurrentIndex(0);
    resultHistoryRef.current = [];
    recordedTrialIndexesRef.current = new Set();
    stimulusElapsedMsRef.current = 0;
    stimulusRunStartedAtRef.current = null;
    stimulusTrialIndexRef.current = null;
    stimulusWallStartedAtRef.current = null;
    saveAssignedTrainingGameResults('attention', []);
    setPhase('fixation');
  }, [resetScheduledStep]);

  const skipGame = useCallback(() => {
    const currentPhase = phaseRef.current;

    if (currentPhase === 'intro' || currentPhase === 'done') {
      return;
    }

    resetScheduledStep();
    stimulusRunStartedAtRef.current = null;

    const submittedAt = Date.now();
    const nextResults = [...resultHistoryRef.current];

    for (let index = 0; index < session.trials.length; index += 1) {
      if (recordedTrialIndexesRef.current.has(index)) {
        continue;
      }

      const trial = session.trials[index];
      if (!trial) {
        continue;
      }

      recordedTrialIndexesRef.current.add(index);
      nextResults.push({
        answerChangeCount: 0,
        durationMs: index === currentIndex ? getStimulusElapsedMs(submittedAt) : 0,
        isCorrect: false,
        orderNo: index + 1,
        presentedPayload: JSON.stringify(trial),
        problemId: null,
        resultPayload: {
          difficultyLevel: trial.difficultyLevel ?? null,
          reactionTimeMs: null,
          response: null,
          skipped: true,
          stimulusType: trial.stimulusType,
          trialIndex: index + 1,
        },
        resultType: 'TRIAL',
        selectedAnswer: 'SKIP',
        ...createResultTiming({
          submittedAt,
          trialStartedAt: index === currentIndex ? stimulusWallStartedAtRef.current : submittedAt,
        }),
      });
    }

    resultHistoryRef.current = nextResults;
    saveAssignedTrainingGameResults('attention', nextResults);
    isPausedRef.current = false;
    setIsPaused(false);
    setPhase('done');
  }, [currentIndex, getStimulusElapsedMs, resetScheduledStep, session.trials]);

  const handleStimulusPress = useCallback(() => {
    if (isPaused || phase !== 'stimulus' || !currentTrial) {
      return;
    }

    resetScheduledStep();
    recordTrialResult(true);
    stimulusRunStartedAtRef.current = null;
    setPhase('feedback');
  }, [currentTrial, isPaused, phase, recordTrialResult, resetScheduledStep]);

  useEffect(() => {
    clearActiveTimeout();

    if (isPaused) {
      return clearActiveTimeout;
    }

    const getPhaseDuration = (defaultDurationMs: number) =>
      pausedPhaseRef.current === phase
        ? timeoutRemainingMsRef.current ?? defaultDurationMs
        : defaultDurationMs;

    if (phase === 'fixation') {
      scheduleStep('fixation', getPhaseDuration(currentTrial?.isiMs ?? session.isiMs), () => {
        setPhase('stimulus');
      });
    }

    if (phase === 'stimulus') {
      if (stimulusTrialIndexRef.current !== currentIndex) {
        stimulusTrialIndexRef.current = currentIndex;
        stimulusElapsedMsRef.current = 0;
        stimulusWallStartedAtRef.current = Date.now();
      }
      stimulusRunStartedAtRef.current = Date.now();

      scheduleStep(
        'stimulus',
        getPhaseDuration(currentTrial?.stimulusMs ?? session.stimulusMs),
        () => {
        if (!currentTrial) {
          setPhase('done');
          return;
        }

        recordTrialResult(false);
        stimulusRunStartedAtRef.current = null;
        setPhase('feedback');
        },
      );
    }

    if (phase === 'feedback') {
      scheduleStep('feedback', getPhaseDuration(HIDE_ANIMATION_MS + NEXT_TRIAL_DELAY_MS), () => {
        moveToNextTrial();
      });
    }

    return clearActiveTimeout;
  }, [
    clearActiveTimeout,
    currentIndex,
    currentTrial,
    isPaused,
    moveToNextTrial,
    phase,
    recordTrialResult,
    scheduleStep,
    session.isiMs,
    session.stimulusMs,
  ]);

  useEffect(() => {
    if (phase === 'intro' || phase === 'done') {
      resetScheduledStep();
      stimulusRunStartedAtRef.current = null;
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

  useEffect(() => {
    if (phase === 'done') {
      saveAssignedTrainingGameResults('attention', resultHistoryRef.current);
    }
  }, [phase]);

  const stimulusLabel = useMemo(() => {
    if (!currentTrial) {
      return '';
    }

    return currentTrial.stimulusType === 'GO' ? 'GO' : 'NO GO';
  }, [currentTrial]);

  return {
    currentTrial,
    isPaused,
    layoutTimer: {
      question: {
        durationMs: null,
        isRunning: false,
        resetKey: 'go-no-go-session',
      },
      total: {
        durationMs: null,
        isRunning: false,
        resetKey: 'go-no-go-session',
      },
    },
    phase,
    pauseGame,
    remainingCount,
    resumeGame,
    skipGame,
    startGame,
    stimulusLabel,
    handleStimulusPress,
  };
}

function readBackendGoNoGoSession() {
  const payloadLevels = getPayloadLevels(getBackendTrainingGameLevels('attention'), 'GO_NOGO');
  const trials = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
    const context = `GO_NOGO.levels[${levelIndex}].payload`;
    const questions = requireArray(payload.questions, `${context}.questions`);
    const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel;
    const isiMs = requirePositiveNumber(payload, 'isiMs', context);
    const stimulusMs = requirePositiveNumber(payload, 'sdMs', context);

    return questions.map((question, index) =>
      toGoNoGoTrial(
        question,
        index,
        difficultyLevel,
        isiMs,
        stimulusMs,
        `${context}.questions[${index}]`,
      ),
    );
  });

  if (trials.length === 0) {
    throw new Error('GO_NOGO: backend questions are empty.');
  }

  return {
    isiMs: trials[0].isiMs ?? 0,
    stimulusMs: trials[0].stimulusMs ?? 0,
    trials,
  };
}

function toGoNoGoTrial(
  question: unknown,
  index: number,
  difficultyLevel: number,
  isiMs: number,
  stimulusMs: number,
  context: string,
): GoNoGoTrial {
  const backendQuestion = requireRecord(question, context);

  return {
    difficultyLevel,
    isiMs,
    order: optionalNumber(backendQuestion, 'order') ?? index + 1,
    stimulusMs,
    stimulusType: requireBoolean(backendQuestion, 'go', context) ? 'GO' : 'NOGO',
  };
}
