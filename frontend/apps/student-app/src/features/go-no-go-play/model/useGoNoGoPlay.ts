import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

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
} from '@/src/features/session-flow/model/store';
import { useTotalTimeLimit } from '@/src/features/session-flow/model/useTotalTimeLimit';
import type {
  GameLayoutTimerStatePair,
  GameProblemResult,
} from '@/src/features/session-flow/types';

import type { GoNoGoPhase, GoNoGoTrial } from './types';

const FEEDBACK_DURATION_MS = 240;

export type UseGoNoGoPlayResult = {
  currentTrial: GoNoGoTrial | null;
  layoutTimer: GameLayoutTimerStatePair;
  phase: GoNoGoPhase;
  remainingCount: number;
  startGame: () => void;
  stimulusLabel: string;
  handleStimulusPress: () => void;
};

export function useGoNoGoPlay(): UseGoNoGoPlayResult {
  const session = useMemo(() => readBackendGoNoGoSession(), []);
  const [phase, setPhase] = useState<GoNoGoPhase>('intro');
  const [currentIndex, setCurrentIndex] = useState(0);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);
  const recordedTrialIndexesRef = useRef<Set<number>>(new Set());
  const stimulusStartedAtRef = useRef<number | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentTrial = session.trials[currentIndex] ?? null;
  const remainingCount =
    phase === 'done' ? 0 : Math.max(session.trials.length - currentIndex, 0);

  const clearScheduledStep = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const moveToNextTrial = useCallback(() => {
    setCurrentIndex((prevIndex) => {
      const nextIndex = prevIndex + 1;

      if (nextIndex >= session.trials.length) {
        setPhase('done');
        return prevIndex;
      }

      setPhase('fixation');
      return nextIndex;
    });
  }, [session.trials.length]);

  const recordTrialResult = useCallback((response: boolean) => {
    if (!currentTrial) {
      return;
    }

    if (recordedTrialIndexesRef.current.has(currentIndex)) {
      return;
    }

    recordedTrialIndexesRef.current.add(currentIndex);

    const submittedAt = Date.now();
    const startedAt = stimulusStartedAtRef.current ?? submittedAt;
    const durationMs = response
      ? submittedAt - startedAt
      : currentTrial.stimulusMs ?? session.stimulusMs;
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
        gameStartedAt: gameStartedAtRef.current,
        submittedAt,
        trialStartedAt: startedAt,
      }),
    };

    resultHistoryRef.current = [...resultHistoryRef.current, result];
  }, [currentIndex, currentTrial, session.stimulusMs]);

  const startGame = useCallback(() => {
    clearScheduledStep();
    setCurrentIndex(0);
    resultHistoryRef.current = [];
    recordedTrialIndexesRef.current = new Set();
    stimulusStartedAtRef.current = null;
    gameStartedAtRef.current = Date.now();
    saveAssignedTrainingGameResults('attention', []);
    setPhase('fixation');
  }, [clearScheduledStep]);

  const handleStimulusPress = useCallback(() => {
    if (phase !== 'stimulus' || !currentTrial) {
      return;
    }

    clearScheduledStep();
    recordTrialResult(true);
    moveToNextTrial();
  };

  const finishSessionDueToTime = () => {
    if (phase === 'intro' || phase === 'done') {
      return;
    }

    clearScheduledStep();
    if (phase === 'stimulus') {
      recordTrialResult(false);
    }
    setPhase('done');
  };

  useTotalTimeLimit({
    durationMs: session.totalTimeLimitMs,
    isRunning: phase !== 'intro' && phase !== 'done',
    onExpire: finishSessionDueToTime,
    resetKey: 'go-no-go-session',
  });

  useEffect(() => {
    clearScheduledStep();

    if (phase === 'fixation') {
      timeoutRef.current = setTimeout(() => {
        setPhase('stimulus');
      }, currentTrial?.fixationMs ?? session.fixationMs);
    }

    if (phase === 'stimulus') {
      stimulusStartedAtRef.current = Date.now();
      timeoutRef.current = setTimeout(() => {
        if (!currentTrial) {
          setPhase('done');
          return;
        }

        recordTrialResult(false);
        moveToNextTrial();
      }, currentTrial.stimulusMs ?? session.stimulusMs);
    }

    if (phase === 'feedback') {
      timeoutRef.current = setTimeout(() => {
        moveToNextTrial();
      }, FEEDBACK_DURATION_MS);
    }

    return clearScheduledStep;
  }, [
    clearScheduledStep,
    currentTrial,
    moveToNextTrial,
    phase,
    recordTrialResult,
    session.fixationMs,
    session.stimulusMs,
  ]);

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
    layoutTimer: {
      question: {
        durationMs: currentTrial?.stimulusMs ?? session.stimulusMs,
        isRunning: phase === 'stimulus',
        resetKey: `${currentIndex}-stimulus`,
      },
      total: {
        durationMs: session.totalTimeLimitMs,
        isRunning: phase !== 'intro' && phase !== 'done',
        resetKey: 'go-no-go-session',
      },
    },
    phase,
    remainingCount,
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
    const fixationMs = requirePositiveNumber(payload, 'fixationMs', context);
    const stimulusMs = requirePositiveNumber(payload, 'sdMs', context);

    return questions.map((question, index) =>
      toGoNoGoTrial(
        question,
        index,
        difficultyLevel,
        fixationMs,
        stimulusMs,
        `${context}.questions[${index}]`,
      ),
    );
  });

  if (trials.length === 0) {
    throw new Error('GO_NOGO: backend questions are empty.');
  }

  return {
    fixationMs: trials[0].fixationMs ?? 0,
    stimulusMs: trials[0].stimulusMs ?? 0,
    totalTimeLimitMs: trials.reduce(
      (sum, trial) => sum + (trial.fixationMs ?? 0) + (trial.stimulusMs ?? 0),
      0,
    ),
    trials,
  };
}

function toGoNoGoTrial(
  question: unknown,
  index: number,
  difficultyLevel: number,
  fixationMs: number,
  stimulusMs: number,
  context: string,
): GoNoGoTrial {
  const backendQuestion = requireRecord(question, context);

  return {
    difficultyLevel,
    fixationMs,
    order: optionalNumber(backendQuestion, 'order') ?? index + 1,
    stimulusMs,
    stimulusType: requireBoolean(backendQuestion, 'go', context) ? 'GO' : 'NOGO',
  };
}
