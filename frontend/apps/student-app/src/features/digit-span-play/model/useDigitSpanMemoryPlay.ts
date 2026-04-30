import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioStatus,
} from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

import {
  getPayloadLevels,
  optionalNumber,
  optionalString,
  requireArray,
  requireNumber,
  requireNumberArray,
  requirePositiveNumber,
  requireRecord,
  requireString,
} from '@/src/features/session-flow/model/backendPayload';
import { createResultTiming } from '@/src/features/session-flow/model/resultTiming';
import {
  getBackendTrainingGameLevels,
  saveAssignedTrainingGameResults,
} from '@/src/features/session-flow/model/store';
import type {
  GameLayoutTimerStatePair,
  GameProblemResult,
} from '@/src/features/session-flow/types';

import type { GameMode, Problem, RoundOutcome, SessionProblems, Stage } from './types';

type SpeechRuntime = {
  SpeechSynthesisUtterance?: new (text?: string) => {
    lang: string;
    pitch: number;
    rate: number;
  };
  speechSynthesis?: {
    cancel: () => void;
    speak: (utterance: unknown) => void;
  };
};

const TRANSITION_SECONDS = 2;
const DIGIT_SPEECH_GAP_MS = 720;
const DIGIT_AUDIO_STATUS_UPDATE_INTERVAL_MS = 100;
const HIGHLIGHT_HOLD_MS = 180;
const ADVANCE_AFTER_ANSWER_MS = 450;

type DigitSpanSession = {
  problems: SessionProblems;
  totalTimeLimitMs: number;
};

export type UseDigitSpanMemoryPlayResult = {
  currentProblem: Problem;
  enteredDigits: number[];
  expectedDigits: number[];
  handleDeletePress: () => void;
  handleDigitPress: (digit: number) => void;
  inputLocked: boolean;
  isSpeaking: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  mode: GameMode;
  outcome: RoundOutcome;
  pressedDigit: number | null;
  remainingCount: number;
  resetSession: () => void;
  startGame: () => void;
  stage: Stage;
  transitionRemainingSeconds: number;
};

export function useDigitSpanMemoryPlay(): UseDigitSpanMemoryPlayResult {
  const session = useMemo(() => readBackendDigitSpanSession(), []);
  const sessionProblems = session.problems;
  const [stage, setStage] = useState<Stage>('intro');
  const [mode, setMode] = useState<GameMode>('forward');
  const [problemIndex, setProblemIndex] = useState(0);
  const [enteredDigits, setEnteredDigits] = useState<number[]>([]);
  const [transitionRemainingSeconds, setTransitionRemainingSeconds] = useState(TRANSITION_SECONDS);
  const [outcome, setOutcome] = useState<RoundOutcome>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isInputReady, setIsInputReady] = useState(false);
  const [pressedDigit, setPressedDigit] = useState<number | null>(null);
  const [totalRemainingMs, setTotalRemainingMs] = useState(session.totalTimeLimitMs);

  const roundTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const audioPlayerRef = useRef<AudioPlayer | null>(null);
  const audioStatusSubscriptionRef = useRef<{ remove: () => void } | null>(null);
  const pressedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const roundSettledRef = useRef(false);
  const roundStartedAtRef = useRef<number | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const totalRemainingMsRef = useRef(session.totalTimeLimitMs);
  const totalTimerStartedAtRef = useRef<number | null>(null);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);
  const enteredDigitsRef = useRef<number[]>([]);
  const finishSessionDueToTimeRef = useRef<() => void>(() => undefined);
  const speechPlaybackIdRef = useRef(0);

  const currentProblem =
    sessionProblems[mode][Math.min(problemIndex, sessionProblems[mode].length - 1)];
  const expectedDigits = currentProblem.answerSequence;
  const inputLocked = stage !== 'playing' || !isInputReady || !!outcome;
  const remainingCount = getRemainingDigitSpanProblemCount(
    sessionProblems,
    mode,
    problemIndex,
    stage,
  );

  const clearRoundTimer = useCallback(() => {
    if (roundTimerRef.current) {
      clearTimeout(roundTimerRef.current);
      roundTimerRef.current = null;
    }
  }, []);

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  const clearSessionTimer = useCallback(() => {
    if (sessionTimerRef.current) {
      clearTimeout(sessionTimerRef.current);
      sessionTimerRef.current = null;
    }
  }, []);

  const pauseTotalTimer = useCallback(() => {
    clearSessionTimer();

    if (totalTimerStartedAtRef.current === null) {
      return;
    }

    const elapsedMs = Date.now() - totalTimerStartedAtRef.current;
    totalTimerStartedAtRef.current = null;
    const nextRemainingMs = Math.max(totalRemainingMsRef.current - elapsedMs, 0);

    totalRemainingMsRef.current = nextRemainingMs;
    setTotalRemainingMs(nextRemainingMs);
  }, [clearSessionTimer]);

  const startTotalTimer = useCallback(() => {
    clearSessionTimer();

    if (totalRemainingMsRef.current <= 0) {
      finishSessionDueToTimeRef.current();
      return;
    }

    totalTimerStartedAtRef.current = Date.now();
    sessionTimerRef.current = setTimeout(() => {
      totalRemainingMsRef.current = 0;
      totalTimerStartedAtRef.current = null;
      setTotalRemainingMs(0);
      finishSessionDueToTimeRef.current();
    }, totalRemainingMsRef.current);
  }, [clearSessionTimer]);

  const stopSpeechPlayback = useCallback(() => {
    speechPlaybackIdRef.current += 1;
    speechTimersRef.current.forEach((timer) => clearTimeout(timer));
    speechTimersRef.current = [];

    audioStatusSubscriptionRef.current?.remove();
    audioStatusSubscriptionRef.current = null;

    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.remove();
      audioPlayerRef.current = null;
    }

    const runtime = globalThis as SpeechRuntime;
    runtime.speechSynthesis?.cancel();
  }, []);

  const clearSpeech = useCallback(() => {
    stopSpeechPlayback();
    setIsSpeaking(false);
    setIsInputReady(false);
  }, [stopSpeechPlayback]);

  const clearPressedTimer = useCallback(() => {
    if (pressedTimerRef.current) {
      clearTimeout(pressedTimerRef.current);
      pressedTimerRef.current = null;
    }
  }, []);

  const resetSession = useCallback(() => {
    clearRoundTimer();
    clearAdvanceTimer();
    clearSessionTimer();
    clearSpeech();
    clearPressedTimer();
    roundSettledRef.current = false;
    resultHistoryRef.current = [];
    saveAssignedTrainingGameResults('memory', []);
    gameStartedAtRef.current = Date.now();
    totalRemainingMsRef.current = session.totalTimeLimitMs;
    totalTimerStartedAtRef.current = null;
    setTotalRemainingMs(session.totalTimeLimitMs);
    setStage('playing');
    setMode('forward');
    setProblemIndex(0);
    enteredDigitsRef.current = [];
    setEnteredDigits([]);
    setIsInputReady(false);
    setTransitionRemainingSeconds(TRANSITION_SECONDS);
    setOutcome(null);
    setPressedDigit(null);
  }, [
    clearAdvanceTimer,
    clearPressedTimer,
    clearRoundTimer,
    clearSessionTimer,
    clearSpeech,
    session.totalTimeLimitMs,
  ]);

  const playSequence = useCallback(
    (problem: Problem, onComplete: () => void) => {
      stopSpeechPlayback();
      const playbackId = speechPlaybackIdRef.current;
      let didComplete = false;
      setIsInputReady(false);
      setIsSpeaking(true);

      const sequence = problem.sequence;
      const runtime = globalThis as SpeechRuntime;
      const Utterance = runtime.SpeechSynthesisUtterance;
      const finishSpeechPlayback = () => {
        if (didComplete || speechPlaybackIdRef.current !== playbackId) {
          return;
        }

        didComplete = true;
        audioStatusSubscriptionRef.current?.remove();
        audioStatusSubscriptionRef.current = null;
        setIsSpeaking(false);
        onComplete();
      };

      if (Platform.OS !== 'web' && problem.audioUrl) {
        void setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: false,
        });
        const player = createAudioPlayer(problem.audioUrl, {
          keepAudioSessionActive: true,
          updateInterval: DIGIT_AUDIO_STATUS_UPDATE_INTERVAL_MS,
        });
        audioPlayerRef.current = player;
        audioStatusSubscriptionRef.current = player.addListener(
          'playbackStatusUpdate',
          (status: AudioStatus) => {
            if (status.didJustFinish) {
              finishSpeechPlayback();
            }
          },
        );
        player.play();
        return;
      } else if (Platform.OS === 'web' && runtime.speechSynthesis && Utterance) {
        sequence.forEach((digit, index) => {
          const timer = setTimeout(() => {
            const utterance = new Utterance(String(digit));
            utterance.lang = 'ko-KR';
            utterance.pitch = 1.06;
            utterance.rate = 0.82;
            runtime.speechSynthesis?.speak(utterance);
          }, index * DIGIT_SPEECH_GAP_MS);

          speechTimersRef.current.push(timer);
        });
      } else {
        AccessibilityInfo.announceForAccessibility(sequence.join(' '));
      }

      const doneTimer = setTimeout(
        () => {
          finishSpeechPlayback();
        },
        sequence.length * DIGIT_SPEECH_GAP_MS + 260,
      );
      speechTimersRef.current.push(doneTimer);
    },
    [stopSpeechPlayback],
  );

  const advanceAfterProblem = useCallback(
    (completedMode: GameMode, completedProblemIndex: number) => {
      stopSpeechPlayback();
      pauseTotalTimer();
      clearAdvanceTimer();
      clearPressedTimer();
      setIsSpeaking(false);
      setIsInputReady(false);
      enteredDigitsRef.current = [];
      setEnteredDigits([]);
      setOutcome(null);
      setPressedDigit(null);

      if (completedMode === 'forward') {
        if (completedProblemIndex >= sessionProblems.forward.length - 1) {
          if (sessionProblems.backward.length === 0) {
            setStage('finished');
            return;
          }

          setTransitionRemainingSeconds(TRANSITION_SECONDS);
          setProblemIndex(0);
          setStage('transition');
          return;
        }

        setProblemIndex(completedProblemIndex + 1);
        return;
      }

      if (completedProblemIndex >= sessionProblems.backward.length - 1) {
        setStage('finished');
        return;
      }

      setProblemIndex(completedProblemIndex + 1);
    },
    [clearAdvanceTimer, clearPressedTimer, pauseTotalTimer, sessionProblems, stopSpeechPlayback],
  );

  const recordRoundResult = useCallback(
    (candidateDigits: number[], nextOutcome: Exclude<RoundOutcome, null>) => {
      const submittedAt = Date.now();
      const trialStartedAt = roundStartedAtRef.current ?? submittedAt;

      resultHistoryRef.current = [
        ...resultHistoryRef.current,
        toDigitSpanProblemResult({
          candidateDigits,
          durationMs: submittedAt - trialStartedAt,
          gameStartedAt: gameStartedAtRef.current,
          outcome: nextOutcome,
          problem: currentProblem,
          submittedAt,
          trialStartedAt,
          trialIndex: resultHistoryRef.current.length,
        }),
      ];
    },
    [currentProblem],
  );

  const settleRound = useCallback(
    (candidateDigits: number[]) => {
      if (roundSettledRef.current) {
        return;
      }

      const nextOutcome = areSameDigits(candidateDigits, expectedDigits) ? 'success' : 'failed';

      roundSettledRef.current = true;
      pauseTotalTimer();
      recordRoundResult(candidateDigits, nextOutcome);
      setOutcome(nextOutcome);
      clearRoundTimer();
      clearAdvanceTimer();
      advanceTimerRef.current = setTimeout(() => {
        advanceAfterProblem(currentProblem.mode, problemIndex);
      }, ADVANCE_AFTER_ANSWER_MS);
    },
    [
      advanceAfterProblem,
      clearAdvanceTimer,
      clearRoundTimer,
      currentProblem.mode,
      expectedDigits,
      problemIndex,
      pauseTotalTimer,
      recordRoundResult,
    ],
  );

  const finishSessionDueToTime = useCallback(() => {
    if (stage === 'intro' || stage === 'finished') {
      return;
    }

    clearRoundTimer();
    clearAdvanceTimer();
    clearPressedTimer();
    clearSpeech();
    pauseTotalTimer();
    totalRemainingMsRef.current = 0;
    totalTimerStartedAtRef.current = null;
    setTotalRemainingMs(0);

    if (stage === 'playing' && !roundSettledRef.current) {
      roundSettledRef.current = true;
      recordRoundResult(enteredDigitsRef.current, 'failed');
    }

    setOutcome(null);
    setStage('finished');
  }, [
    clearAdvanceTimer,
    clearPressedTimer,
    clearRoundTimer,
    clearSpeech,
    pauseTotalTimer,
    recordRoundResult,
    stage,
  ]);

  useEffect(() => {
    finishSessionDueToTimeRef.current = finishSessionDueToTime;
  }, [finishSessionDueToTime]);

  const handleDigitPress = (digit: number) => {
    if (inputLocked || enteredDigits.length >= expectedDigits.length) {
      return;
    }

    clearPressedTimer();
    setPressedDigit(digit);
    pressedTimerRef.current = setTimeout(() => {
      setPressedDigit(null);
    }, HIGHLIGHT_HOLD_MS);

    const nextDigits = [...enteredDigits, digit];
    enteredDigitsRef.current = nextDigits;
    setEnteredDigits(nextDigits);

    if (nextDigits.length === expectedDigits.length) {
      settleRound(nextDigits);
    }
  };

  const handleDeletePress = () => {
    if (inputLocked || enteredDigits.length === 0) {
      return;
    }

    const nextDigits = enteredDigits.slice(0, -1);
    enteredDigitsRef.current = nextDigits;
    setEnteredDigits(nextDigits);
  };

  useEffect(() => {
    return () => {
      clearAdvanceTimer();
      clearRoundTimer();
      clearSessionTimer();
      clearPressedTimer();
      stopSpeechPlayback();
    };
  }, [
    clearAdvanceTimer,
    clearPressedTimer,
    clearRoundTimer,
    clearSessionTimer,
    stopSpeechPlayback,
  ]);

  useEffect(() => {
    if (stage !== 'transition') {
      return;
    }

    clearRoundTimer();
    stopSpeechPlayback();

    const tickInterval = setInterval(() => {
      setTransitionRemainingSeconds((current) => Math.max(current - 1, 0));
    }, 1000);
    const transitionTimer = setTimeout(() => {
      setMode('backward');
      setProblemIndex(0);
      enteredDigitsRef.current = [];
      setEnteredDigits([]);
      setIsInputReady(false);
      setOutcome(null);
      setStage('playing');
    }, TRANSITION_SECONDS * 1000);

    return () => {
      clearInterval(tickInterval);
      clearTimeout(transitionTimer);
    };
  }, [clearRoundTimer, stage, stopSpeechPlayback]);

  useEffect(() => {
    if (stage !== 'playing') {
      return;
    }

    clearRoundTimer();
    roundSettledRef.current = false;
    roundStartedAtRef.current = null;

    const startAnswerWindow = () => {
      if (roundSettledRef.current) {
        return;
      }

      clearRoundTimer();
      roundStartedAtRef.current = Date.now();
      setIsInputReady(true);
      startTotalTimer();
      roundTimerRef.current = setTimeout(() => {
        if (!roundSettledRef.current) {
          roundSettledRef.current = true;
          pauseTotalTimer();
          recordRoundResult(enteredDigitsRef.current, 'failed');
          setOutcome('failed');
        }

        advanceAfterProblem(currentProblem.mode, problemIndex);
      }, currentProblem.dwellMs);
    };

    const speechStartTimer = setTimeout(() => {
      playSequence(currentProblem, startAnswerWindow);
    }, 0);

    return () => {
      clearTimeout(speechStartTimer);
      clearRoundTimer();
    };
  }, [
    advanceAfterProblem,
    clearRoundTimer,
    currentProblem.dwellMs,
    currentProblem.id,
    currentProblem.mode,
    currentProblem,
    playSequence,
    pauseTotalTimer,
    problemIndex,
    recordRoundResult,
    startTotalTimer,
    stage,
  ]);

  useEffect(() => {
    if (stage === 'finished') {
      saveAssignedTrainingGameResults('memory', resultHistoryRef.current);
    }
  }, [stage]);

  return {
    currentProblem,
    enteredDigits,
    expectedDigits,
    handleDeletePress,
    handleDigitPress,
    inputLocked,
    isSpeaking,
    layoutTimer: {
      question: {
        durationMs: currentProblem.dwellMs,
        isRunning: stage === 'playing' && isInputReady && !outcome,
        resetKey: currentProblem.id,
      },
      total: {
        durationMs: totalRemainingMs,
        isRunning: stage === 'playing' && isInputReady && !outcome,
        resetKey: `digit-span-session-${stage}-${mode}-${problemIndex}-${totalRemainingMs}`,
      },
    },
    mode,
    outcome,
    pressedDigit,
    remainingCount,
    resetSession,
    startGame: resetSession,
    stage,
    transitionRemainingSeconds,
  };
}

function readBackendDigitSpanSession(): DigitSpanSession {
  const payloadLevels = getPayloadLevels(getBackendTrainingGameLevels('memory'), 'DIGIT_SPAN');
  let totalSessionSeconds = 0;
  const problems = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
    const context = `DIGIT_SPAN.levels[${levelIndex}].payload`;
    const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel;
    const forwardResponseTimeMs = requirePositiveNumber(payload, 'forwardResponseTimeMs', context);
    const backwardResponseTimeMs = requirePositiveNumber(payload, 'backwardResponseTimeMs', context);
    const levelTotalSessionTime = optionalNumber(payload, 'totalSessionTime');
    const questions = requireArray(payload.questions, `${context}.questions`);

    totalSessionSeconds = Math.max(totalSessionSeconds, levelTotalSessionTime ?? 0);

    return questions.map((question, index) =>
      toDigitSpanProblem(
        question,
        {
          backwardResponseTimeMs,
          difficultyLevel,
          forwardResponseTimeMs,
          levelIndex,
        },
        `${context}.questions[${index}]`,
      ),
    );
  });
  const sessionProblems = {
    backward: problems.filter((problem) => problem.mode === 'backward'),
    forward: problems.filter((problem) => problem.mode === 'forward'),
  };

  if (sessionProblems.forward.length === 0) {
    throw new Error('DIGIT_SPAN: backend forward questions are empty.');
  }

  return {
    problems: sessionProblems,
    totalTimeLimitMs:
      totalSessionSeconds > 0
        ? totalSessionSeconds * 1000
        : problems.reduce((sum, problem) => sum + problem.dwellMs, 0),
  };
}

function toDigitSpanProblem(
  question: unknown,
  config: {
    backwardResponseTimeMs: number;
    difficultyLevel: number;
    forwardResponseTimeMs: number;
    levelIndex: number;
  },
  context: string,
): Problem {
  const backendQuestion = requireRecord(question, context);
  const mode = readMode(requireString(backendQuestion, 'mode', context), `${context}.mode`);
  const sequence = requireNumberArray(backendQuestion.digitSequence, `${context}.digitSequence`);
  const answerSequence = requireNumberArray(backendQuestion.answerSequence, `${context}.answerSequence`);
  const audioUrl = optionalString(backendQuestion, 'audioUrl') ?? '';
  const order = requireNumber(backendQuestion, 'order', context);

  return {
    answerSequence,
    audioUrl,
    difficultyLevel: config.difficultyLevel,
    dwellMs: mode === 'forward' ? config.forwardResponseTimeMs : config.backwardResponseTimeMs,
    id: `backend-digit-span-${config.levelIndex}-${mode}-${order}`,
    mode,
    order,
    sequence,
  };
}

function toDigitSpanProblemResult({
  candidateDigits,
  durationMs,
  gameStartedAt,
  outcome,
  problem,
  submittedAt,
  trialStartedAt,
  trialIndex,
}: {
  candidateDigits: number[];
  durationMs: number;
  gameStartedAt: number | null;
  outcome: Exclude<RoundOutcome, null>;
  problem: Problem;
  submittedAt: number;
  trialStartedAt: number | null;
  trialIndex: number;
}): GameProblemResult {
  return {
    answerChangeCount: 0,
    durationMs,
    isCorrect: outcome === 'success',
    orderNo: trialIndex + 1,
    presentedPayload: JSON.stringify({
      difficultyLevel: problem.difficultyLevel,
      mode: problem.mode,
      order: problem.order,
      sequence: problem.sequence,
    }),
    problemId: null,
    resultPayload: {
      answerSequence: problem.answerSequence,
      difficultyLevel: problem.difficultyLevel,
      enteredDigits: candidateDigits,
      mode: problem.mode,
      order: problem.order,
      outcome,
      sequence: problem.sequence,
      trialIndex: trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: candidateDigits.length > 0 ? candidateDigits.join('') : 'NONE',
    ...createResultTiming({
      gameStartedAt,
      submittedAt,
      trialStartedAt,
    }),
  };
}

function readMode(value: string, context: string): GameMode {
  if (value === 'forward' || value === 'backward') {
    return value;
  }

  throw new Error(`${context}: expected forward or backward.`);
}

function areSameDigits(left: readonly number[], right: readonly number[]) {
  return left.length === right.length && left.every((digit, index) => digit === right[index]);
}

function getRemainingDigitSpanProblemCount(
  sessionProblems: SessionProblems,
  mode: GameMode,
  problemIndex: number,
  stage: Stage,
) {
  if (stage === 'finished') {
    return 0;
  }

  if (stage === 'intro') {
    return sessionProblems.forward.length + sessionProblems.backward.length;
  }

  if (stage === 'transition') {
    return sessionProblems.backward.length;
  }

  if (mode === 'forward') {
    return (
      Math.max(sessionProblems.forward.length - problemIndex, 0) +
      sessionProblems.backward.length
    );
  }

  return Math.max(sessionProblems.backward.length - problemIndex, 0);
}
