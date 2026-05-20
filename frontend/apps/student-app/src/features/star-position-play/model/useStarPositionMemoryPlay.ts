import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import yellowStarImage from '@/assets/images/star-position/yellow-star.png';
import {
  getPayloadLevels,
  optionalNumber,
  requireArray,
  requireBoolean,
  requireNumber,
  requirePositiveNumber,
  requireRecord,
} from '@/src/features/session-flow/model/backendPayload';
import {
  createResultTiming,
  toBackendTimestamp,
} from '@/src/features/session-flow/model/resultTiming';
import {
  getBackendTrainingGameLevels,
  saveAssignedTrainingGameResults,
  setActiveAttentionResultOrderNo,
} from '@/src/features/session-flow/model/store';
import { useTotalTimeLimit } from '@/src/features/session-flow/model/useTotalTimeLimit';
import type {
  GameLayoutTimerStatePair,
  GameProblemResult,
} from '@/src/features/session-flow/types';

import type { Phase, RoundCue, RoundState } from './types';

const STAR_IMAGES = [
  yellowStarImage,
] as const;

const CUE_GAP_MS = 260;
const RESULT_DELAY_MS = 2500;

export type StarPositionSession = {
  rounds: RoundState[];
  totalSessionMs: number;
};

export type UseStarPositionMemoryPlayOptions = {
  allowCorrection?: boolean;
  disableResponseLimit?: boolean;
  persistResults?: boolean;
  resultDelayMs?: number;
  session?: StarPositionSession;
};

export type UseStarPositionMemoryPlayResult = {
  guideText: string;
  handleRestart: () => void;
  handleSlotPress: (slotIndex: number) => void;
  highlightedSlotIndex: number | null;
  correctionSlotIndex: number | null;
  isPaused: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  pauseGame: () => void;
  phase: Phase;
  remainingCount: number;
  resumeGame: () => void;
  round: RoundState;
  roundOutcome: 'failed' | 'success' | null;
  sessionEnded: boolean;
  slotIndices: number[];
  skipGame: () => void;
  startGame: () => void;
  visibleCue: RoundCue | null;
};

export function useStarPositionMemoryPlay(
  options: UseStarPositionMemoryPlayOptions = {},
): UseStarPositionMemoryPlayResult {
  const {
    allowCorrection = false,
    disableResponseLimit = false,
    persistResults = true,
    resultDelayMs = RESULT_DELAY_MS,
    session: sessionOverride,
  } = options;
  const session = useMemo(
    () => sessionOverride ?? readBackendStarPositionSession(),
    [sessionOverride],
  );
  const [sessionRemainingMs, setSessionRemainingMs] = useState(session.totalSessionMs);
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [roundIndex, setRoundIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('intro');
  const [round, setRound] = useState<RoundState>(() => session.rounds[0]);
  const [memorizeStep, setMemorizeStep] = useState(0);
  const [selectedSlotIndices, setSelectedSlotIndices] = useState<number[]>([]);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [roundOutcome, setRoundOutcome] = useState<'failed' | 'success' | null>(null);
  const [highlightedSlotIndex, setHighlightedSlotIndex] = useState<number | null>(null);
  const [correctionSlotIndex, setCorrectionSlotIndex] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  const highlightTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextRoundTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const roundSettledRef = useRef(false);
  const roundStartedAtRef = useRef(0);
  const gameStartedAtRef = useRef<number | null>(null);
  const recallRemainingMsRef = useRef(0);
  const recallTimerStartedAtRef = useRef<number | null>(null);
  const recallTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pauseStartedAtRef = useRef<number | null>(null);
  const selectedSlotIndicesRef = useRef<number[]>([]);
  const mistakeCountRef = useRef(0);
  const sessionRemainingRef = useRef(session.totalSessionMs);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);

  const slotIndices = useMemo(
    () => round.slotIndices,
    [round.slotIndices],
  );
  const sessionEnded = sessionCompleted || sessionRemainingMs <= 0;
  const remainingCount = sessionEnded ? 0 : Math.max(session.rounds.length - roundIndex, 0);
  const hasNextRound = roundIndex < session.rounds.length - 1;

  useEffect(() => {
    const activeOrderNo =
      !isPaused && !sessionEnded && (phase === 'memorize' || phase === 'recall')
        ? roundIndex + 1
        : null;

    setActiveAttentionResultOrderNo('memory', activeOrderNo);

    return () => setActiveAttentionResultOrderNo('memory', null);
  }, [isPaused, phase, roundIndex, sessionEnded]);

  const guideText =
    phase === 'memorize'
      ? '별 위치를 기억해보세요'
      : phase === 'transition'
        ? hasNextRound
          ? '새로운 별이 곧 반짝여요'
          : '잠시만 기다려요'
        : '이제 별이 반짝인 순서대로 눌러보세요';
  const visibleCue = useMemo(() => {
    if (phase !== 'memorize' || sessionEnded || memorizeStep % 2 === 1) {
      return null;
    }

    return round.cues[Math.floor(memorizeStep / 2)] ?? null;
  }, [memorizeStep, phase, round.cues, sessionEnded]);

  useEffect(() => {
    selectedSlotIndicesRef.current = selectedSlotIndices;
  }, [selectedSlotIndices]);

  useEffect(() => {
    mistakeCountRef.current = mistakeCount;
  }, [mistakeCount]);

  useEffect(() => {
    sessionRemainingRef.current = sessionRemainingMs;
  }, [sessionRemainingMs]);

  const clearTimers = useCallback(() => {
    if (nextRoundTimeoutRef.current) {
      clearTimeout(nextRoundTimeoutRef.current);
      nextRoundTimeoutRef.current = null;
    }

    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
      highlightTimeoutRef.current = null;
    }
  }, []);

  const clearRecallTimer = useCallback(() => {
    if (recallTimeoutRef.current) {
      clearTimeout(recallTimeoutRef.current);
      recallTimeoutRef.current = null;
    }
    recallTimerStartedAtRef.current = null;
  }, []);

  const pauseRecallTimer = useCallback(() => {
    if (recallTimeoutRef.current) {
      clearTimeout(recallTimeoutRef.current);
      recallTimeoutRef.current = null;
    }

    if (recallTimerStartedAtRef.current !== null) {
      recallRemainingMsRef.current = Math.max(
        recallRemainingMsRef.current - (Date.now() - recallTimerStartedAtRef.current),
        0,
      );
      recallTimerStartedAtRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);
  useEffect(() => clearRecallTimer, [clearRecallTimer]);

  const prepareRound = useCallback(
    (nextRoundIndex: number) => {
      clearTimers();

      const nextRound = session.rounds[nextRoundIndex];

      if (!nextRound) {
        setSessionRemainingMs(0);
        return;
      }

      roundSettledRef.current = false;
      roundStartedAtRef.current = Date.now();
      recallRemainingMsRef.current = nextRound.responseTimeMs;
      pauseStartedAtRef.current = null;
      selectedSlotIndicesRef.current = [];
      mistakeCountRef.current = 0;
      setRound(nextRound);
      setSessionCompleted(false);
      setPhase('memorize');
      setMemorizeStep(0);
      setSelectedSlotIndices([]);
      setMistakeCount(0);
      setRoundOutcome(null);
      setHighlightedSlotIndex(null);
      setCorrectionSlotIndex(null);
      setIsPaused(false);
    },
    [clearTimers, session.rounds],
  );

  const resetSession = useCallback(() => {
    resultHistoryRef.current = [];
    if (persistResults) {
      saveAssignedTrainingGameResults('memory', []);
    }
    gameStartedAtRef.current = Date.now();
    setSessionRemainingMs(session.totalSessionMs);
    setSessionCompleted(false);
    setRoundIndex(0);
    prepareRound(0);
  }, [persistResults, prepareRound, session.totalSessionMs]);

  const completeRound = useCallback(
    (outcome: 'failed' | 'success') => {
      if (isPaused || roundSettledRef.current) {
        return;
      }

      roundSettledRef.current = true;
      clearRecallTimer();
      setRoundOutcome(outcome);
      setPhase('transition');
      const submittedAt = Date.now();
      resultHistoryRef.current = [
        ...resultHistoryRef.current,
        toStarPositionProblemResult({
          durationMs: submittedAt - roundStartedAtRef.current,
          gameStartedAt: gameStartedAtRef.current,
          mistakeCount: mistakeCountRef.current,
          outcome,
          round,
          selectedSlotIndices: selectedSlotIndicesRef.current,
          submittedAt,
          trialStartedAt: roundStartedAtRef.current,
          trialIndex: resultHistoryRef.current.length,
        }),
      ];

      nextRoundTimeoutRef.current = setTimeout(() => {
        if (roundIndex >= session.rounds.length - 1) {
          if (persistResults) {
            saveAssignedTrainingGameResults('memory', resultHistoryRef.current);
          }
          setSessionCompleted(true);
          setSessionRemainingMs(0);
          return;
        }

        if (sessionRemainingRef.current <= 0) {
          if (persistResults) {
            saveAssignedTrainingGameResults('memory', resultHistoryRef.current);
          }
          return;
        }

        const nextRoundIndex = roundIndex + 1;
        setRoundIndex(nextRoundIndex);
        prepareRound(nextRoundIndex);
      }, resultDelayMs);
    },
    [
      clearRecallTimer,
      isPaused,
      persistResults,
      prepareRound,
      resultDelayMs,
      round,
      roundIndex,
      session.rounds.length,
    ],
  );

  const finishSessionDueToTime = useCallback(() => {
    if (isPaused || phase === 'intro' || sessionEnded) {
      return;
    }

    clearTimers();

    if (!roundSettledRef.current) {
      roundSettledRef.current = true;
      const submittedAt = Date.now();
      resultHistoryRef.current = [
        ...resultHistoryRef.current,
        toStarPositionProblemResult({
          durationMs: submittedAt - roundStartedAtRef.current,
          gameStartedAt: gameStartedAtRef.current,
          mistakeCount: mistakeCountRef.current,
          outcome: 'failed',
          round,
          selectedSlotIndices: selectedSlotIndicesRef.current,
          submittedAt,
          trialStartedAt: roundStartedAtRef.current,
          trialIndex: resultHistoryRef.current.length,
        }),
      ];
      setRoundOutcome('failed');
    }

    if (persistResults) {
      saveAssignedTrainingGameResults('memory', resultHistoryRef.current);
    }
    setSessionRemainingMs(0);
  }, [clearTimers, isPaused, persistResults, phase, round, sessionEnded]);

  useTotalTimeLimit({
    durationMs: session.totalSessionMs,
    isRunning: !disableResponseLimit && !isPaused && phase !== 'intro' && !sessionEnded,
    onExpire: finishSessionDueToTime,
    preserveRemainingOnStop: true,
    resetKey: 'star-position-session',
  });

  const skipGame = useCallback(() => {
    if (phase === 'intro' || sessionEnded) {
      return;
    }

    clearTimers();
    pauseRecallTimer();

    const recordedOrderNos = new Set(resultHistoryRef.current.map((result) => result.orderNo));
    const submittedAt = Date.now();
    const nextResults = [...resultHistoryRef.current];

    session.rounds.forEach((targetRound, targetIndex) => {
      const orderNo = targetIndex + 1;

      if (recordedOrderNos.has(orderNo)) {
        return;
      }

      const isCurrentRound = targetIndex === roundIndex;
      const trialStartedAt = isCurrentRound ? roundStartedAtRef.current : submittedAt;
      const selectedSlots = isCurrentRound ? selectedSlotIndicesRef.current : [];

      nextResults.push(
        toStarPositionProblemResult({
          durationMs: submittedAt - (trialStartedAt ?? submittedAt),
          gameStartedAt: gameStartedAtRef.current,
          mistakeCount: isCurrentRound ? mistakeCountRef.current : 0,
          outcome: 'failed',
          round: targetRound,
          selectedSlotIndices: selectedSlots,
          submittedAt,
          trialStartedAt,
          trialIndex: targetIndex,
        }),
      );
    });

    roundSettledRef.current = true;
    resultHistoryRef.current = nextResults;

    if (persistResults) {
      saveAssignedTrainingGameResults('memory', nextResults);
    }

    setRoundOutcome('failed');
    setHighlightedSlotIndex(null);
    setCorrectionSlotIndex(null);
    setIsPaused(false);
    setSessionCompleted(true);
    setSessionRemainingMs(0);
  }, [
    clearTimers,
    pauseRecallTimer,
    persistResults,
    phase,
    roundIndex,
    session.rounds,
    sessionEnded,
  ]);

  const handleRestart = () => {
    resetSession();
  };

  const handleSlotPress = (slotIndex: number) => {
    if (isPaused || phase !== 'recall' || roundOutcome || sessionEnded) {
      return;
    }

    const currentSelectionCount = selectedSlotIndicesRef.current.length;
    const targetSelectionCount = round.targetSlotIndices.length;

    if (currentSelectionCount >= targetSelectionCount) {
      return;
    }

    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
    }

    setHighlightedSlotIndex(slotIndex);
    highlightTimeoutRef.current = setTimeout(() => {
      setHighlightedSlotIndex(null);
    }, 1000);

    const expectedSlotIndex = round.targetSlotIndices[currentSelectionCount];
    const isCorrectSelection = slotIndex === expectedSlotIndex;
    const nextMistakeCount = mistakeCountRef.current + (isCorrectSelection ? 0 : 1);

    mistakeCountRef.current = nextMistakeCount;
    setMistakeCount(nextMistakeCount);

    if (!isCorrectSelection && allowCorrection) {
      setCorrectionSlotIndex(expectedSlotIndex);
      return;
    }

    const nextSelections = [...selectedSlotIndicesRef.current, slotIndex];

    selectedSlotIndicesRef.current = nextSelections;
    setSelectedSlotIndices(nextSelections);
    setCorrectionSlotIndex(null);

    if (nextSelections.length >= targetSelectionCount) {
      completeRound(allowCorrection || nextMistakeCount === 0 ? 'success' : 'failed');
    }
  };

  const pauseGame = useCallback(() => {
    if (isPaused || sessionEnded || roundOutcome || phase === 'intro') {
      return;
    }

    clearTimers();
    pauseRecallTimer();
    setHighlightedSlotIndex(null);
    pauseStartedAtRef.current = Date.now();
    setIsPaused(true);
  }, [clearTimers, isPaused, pauseRecallTimer, phase, roundOutcome, sessionEnded]);

  const resumeGame = useCallback(() => {
    if (sessionEnded || phase === 'intro') {
      return;
    }

    const pauseStartedAt = pauseStartedAtRef.current;
    if (pauseStartedAt !== null) {
      const pauseDurationMs = Date.now() - pauseStartedAt;
      roundStartedAtRef.current += pauseDurationMs;
      if (gameStartedAtRef.current !== null) {
        gameStartedAtRef.current += pauseDurationMs;
      }
    }
    pauseStartedAtRef.current = null;
    setIsPaused(false);
  }, [phase, sessionEnded]);

  useEffect(() => {
    if (disableResponseLimit) {
      return undefined;
    }

    if (isPaused || phase === 'intro' || sessionEnded) {
      clearTimers();
      return;
    }

    const interval = setInterval(() => {
      setSessionRemainingMs((current) => Math.max(current - 1000, 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [clearTimers, disableResponseLimit, isPaused, phase, sessionEnded]);

  useEffect(() => {
    if (phase !== 'memorize' || isPaused || sessionEnded) {
      return;
    }

    const totalCueSteps = round.cues.length * 2;

    if (memorizeStep >= totalCueSteps) {
      const transitionTimeout = setTimeout(() => {
        setPhase('recall');
      }, CUE_GAP_MS);

      return () => clearTimeout(transitionTimeout);
    }

    const stepDuration = memorizeStep % 2 === 0 ? round.displayTimeMs : CUE_GAP_MS;
    const stepTimeout = setTimeout(() => {
      setMemorizeStep((current) => current + 1);
    }, stepDuration);

    return () => clearTimeout(stepTimeout);
  }, [isPaused, memorizeStep, phase, round.cues.length, round.displayTimeMs, sessionEnded]);

  useEffect(() => {
    if (disableResponseLimit || isPaused || phase !== 'recall' || roundOutcome || sessionEnded) {
      return;
    }

    recallTimeoutRef.current = setTimeout(() => {
      completeRound('failed');
    }, Math.max(recallRemainingMsRef.current, 0));
    recallTimerStartedAtRef.current = Date.now();

    return pauseRecallTimer;
  }, [
    completeRound,
    disableResponseLimit,
    isPaused,
    pauseRecallTimer,
    phase,
    round.id,
    round.responseTimeMs,
    roundOutcome,
    sessionEnded,
  ]);

  useEffect(() => {
    if (sessionEnded) {
      if (phase !== 'intro' && !roundSettledRef.current) {
        roundSettledRef.current = true;
        const submittedAt = Date.now();
        resultHistoryRef.current = [
          ...resultHistoryRef.current,
          toStarPositionProblemResult({
            durationMs: submittedAt - roundStartedAtRef.current,
            gameStartedAt: gameStartedAtRef.current,
            mistakeCount: mistakeCountRef.current,
            outcome: 'failed',
            round,
            selectedSlotIndices: selectedSlotIndicesRef.current,
            submittedAt,
            trialStartedAt: roundStartedAtRef.current,
            trialIndex: resultHistoryRef.current.length,
          }),
        ];
        setRoundOutcome('failed');
      }

      if (persistResults) {
        saveAssignedTrainingGameResults('memory', resultHistoryRef.current);
      }
    }
  }, [persistResults, phase, round, sessionEnded]);

  return {
    guideText,
    handleRestart,
    handleSlotPress,
    highlightedSlotIndex,
    correctionSlotIndex,
    isPaused,
    layoutTimer: {
      question: {
        durationMs: disableResponseLimit ? null : round.responseTimeMs,
        isRunning:
          !disableResponseLimit && !isPaused && phase === 'recall' && !sessionEnded && !roundOutcome,
        resetKey: round.id,
      },
      total: {
        durationMs: disableResponseLimit ? null : session.totalSessionMs,
        isRunning: !disableResponseLimit && !isPaused && phase !== 'intro' && !sessionEnded,
        resetKey: 'star-position-session',
      },
    },
    pauseGame,
    phase,
    remainingCount,
    resumeGame,
    round,
    roundOutcome,
    sessionEnded,
    slotIndices,
    skipGame,
    startGame: handleRestart,
    visibleCue,
  };
}

function readBackendStarPositionSession(): StarPositionSession {
  const payloadLevels = getPayloadLevels(
    getBackendTrainingGameLevels('memory'),
    'STAR_POSITION_MEMORY',
  );
  let totalSessionSeconds = 0;
  const rounds = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
    const context = `STAR_POSITION_MEMORY.levels[${levelIndex}].payload`;
    const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel;
    const displayTimeMs = requirePositiveNumber(payload, 'displayTimeMs', context);
    const responseTimeMs = requirePositiveNumber(payload, 'responseTimeMs', context);
    const levelTotalSessionTime = optionalNumber(payload, 'totalSessionTime');
    const questions = requireArray(payload.questions, `${context}.questions`);

    totalSessionSeconds = Math.max(totalSessionSeconds, levelTotalSessionTime ?? 0);

    return questions.map((question, index) =>
      toRoundState(
        question,
        {
          difficultyLevel,
          displayTimeMs,
          levelIndex,
          responseTimeMs,
        },
        `${context}.questions[${index}]`,
      ),
    );
  });

  if (rounds.length === 0) {
    throw new Error('STAR_POSITION_MEMORY: backend questions are empty.');
  }

  return {
    rounds,
    totalSessionMs: Math.max(totalSessionSeconds * 1000, rounds.length * 1000),
  };
}

function toRoundState(
  question: unknown,
  config: {
    difficultyLevel: number;
    displayTimeMs: number;
    levelIndex: number;
    responseTimeMs: number;
  },
  context: string,
): RoundState {
  const backendQuestion = requireRecord(question, context);
  const positions = requireArray(backendQuestion.positions, `${context}.positions`);
  const answerSequence = requireArray(backendQuestion.answerSequence, `${context}.answerSequence`)
    .map((slotIndex, index) => {
      if (typeof slotIndex !== 'number') {
        throw new Error(`${context}.answerSequence[${index}]: expected number.`);
      }

      return slotIndex;
    });
  const order = requireNumber(backendQuestion, 'order', context);
  const cues = positions.map((position, index) =>
    toRoundCue(position, `${context}.positions[${index}]`, order),
  );
  const slotIndices = getRoundSlotIndices(cues, answerSequence);

  return {
    cues,
    difficultyLevel: config.difficultyLevel,
    displayTimeMs: config.displayTimeMs,
    id: `backend-star-${config.levelIndex}-${order}`,
    order,
    responseTimeMs: config.responseTimeMs,
    slotCount: slotIndices.length,
    slotIndices,
    starImage: STAR_IMAGES[(order + config.levelIndex) % STAR_IMAGES.length],
    targetSlotIndices: answerSequence,
  };
}

function getRoundSlotIndices(cues: readonly RoundCue[], answerSequence: readonly number[]) {
  const slotIndices = new Set<number>();

  cues.forEach((cue) => {
    slotIndices.add(cue.slotIndex);
  });
  answerSequence.forEach((slotIndex) => {
    slotIndices.add(slotIndex);
  });

  return Array.from(slotIndices).sort((left, right) => left - right);
}

function toRoundCue(position: unknown, context: string, order: number): RoundCue {
  const backendPosition = requireRecord(position, context);
  const slotIndex = requireNumber(backendPosition, 'index', context);
  const target = requireBoolean(backendPosition, 'target', context);

  return {
    id: `${order}-${slotIndex}-${target ? 'target' : 'distractor'}`,
    slotIndex,
    type: target ? 'target' : 'distractor',
  };
}

function toStarPositionProblemResult({
  durationMs,
  gameStartedAt,
  mistakeCount,
  outcome,
  round,
  selectedSlotIndices,
  submittedAt,
  trialStartedAt,
  trialIndex,
}: {
  durationMs: number;
  gameStartedAt: number | null;
  mistakeCount: number;
  outcome: 'failed' | 'success';
  round: RoundState;
  selectedSlotIndices: number[];
  submittedAt: number;
  trialStartedAt: number | null;
  trialIndex: number;
}): GameProblemResult {
  const orderStartedAt = trialStartedAt ?? submittedAt;

  return {
    answerChangeCount: mistakeCount,
    durationMs,
    isCorrect: outcome === 'success',
    orderNo: trialIndex + 1,
    presentedPayload: JSON.stringify({
      cues: round.cues,
      order: round.order,
      targetSlotIndices: round.targetSlotIndices,
    }),
    problemId: null,
    resultPayload: {
      difficultyLevel: round.difficultyLevel,
      displayTimeMs: round.displayTimeMs,
      mistakeCount,
      order: round.order,
      orderStartedAt: toBackendTimestamp(orderStartedAt),
      orderSubmittedAt: toBackendTimestamp(submittedAt),
      outcome,
      responseTimeMs: round.responseTimeMs,
      selectedSlotIndices,
      targetSlotIndices: round.targetSlotIndices,
      trialIndex: trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: selectedSlotIndices.length > 0 ? selectedSlotIndices.join(',') : 'NONE',
    ...createResultTiming({
      gameStartedAt,
      submittedAt,
      trialStartedAt,
    }),
  };
}
