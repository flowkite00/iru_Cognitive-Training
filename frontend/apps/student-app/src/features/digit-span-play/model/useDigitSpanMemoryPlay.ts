import type { AudioPlayer } from 'expo-audio';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Platform } from 'react-native';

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
import {
  createResultTiming,
  toBackendTimestamp,
} from '@/src/features/session-flow/model/resultTiming';
import {
  getBackendTrainingGameLevels,
  saveAssignedTrainingGameResults,
  setActiveAttentionResultOrderNo,
} from '@/src/features/session-flow/model/store';
import type {
  GameLayoutTimerStatePair,
  GameProblemResult,
} from '@/src/features/session-flow/types';
import {
  playAudioSourceWithCompletion,
  preloadAudioSources,
  stopAndRemoveAudioPlayer,
} from '@/src/shared/audio';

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
const MIN_DIGIT_AUDIO_FALLBACK_MS = 7000;
const HIGHLIGHT_HOLD_MS = 180;
const ADVANCE_AFTER_ANSWER_MS = 450;

type DigitSpanSession = {
  problems: SessionProblems;
  totalTimeLimitMs: number;
};

type StartDigitSpanGameOptions = {
  startPaused?: boolean;
};

export type UseDigitSpanMemoryPlayResult = {
  currentProblem: Problem;
  enteredDigits: number[];
  expectedDigits: number[];
  handleCheckPress: () => void;
  handleDeletePress: () => void;
  handleDigitPress: (digit: number) => void;
  inputLocked: boolean;
  isInputReady: boolean;
  isPaused: boolean;
  isSpeaking: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  mode: GameMode;
  outcome: RoundOutcome;
  pressedDigit: number | null;
  remainingCount: number;
  pauseGame: () => void;
  resetSession: (options?: StartDigitSpanGameOptions) => void | Promise<void>;
  resumeGame: () => void;
  skipGame: () => void;
  startGame: (options?: StartDigitSpanGameOptions) => void | Promise<void>;
  startTransitionRound: () => void;
  stage: Stage;
  transitionRemainingSeconds: number;
};

export function useDigitSpanMemoryPlay(): UseDigitSpanMemoryPlayResult {
  const session = useMemo(() => readBackendDigitSpanSession(), []);
  const sessionProblems = session.problems;
  const [stage, setStage] = useState<Stage>('intro');
  const [problemIndex, setProblemIndex] = useState(0);
  const [enteredDigits, setEnteredDigits] = useState<number[]>([]);
  const [transitionRemainingSeconds, setTransitionRemainingSeconds] = useState(TRANSITION_SECONDS);
  const [outcome, setOutcome] = useState<RoundOutcome>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isInputReady, setIsInputReady] = useState(false);
  const [pressedDigit, setPressedDigit] = useState<number | null>(null);
  const [totalRemainingMs, setTotalRemainingMs] = useState(session.totalTimeLimitMs);
  const [isPaused, setIsPaused] = useState(false);

  const roundTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const audioPlayerRef = useRef<AudioPlayer | null>(null);
  const audioCleanupRef = useRef<(() => void) | null>(null);
  const audioStatusSubscriptionRef = useRef<{ remove: () => void } | null>(null);
  const pressedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const roundSettledRef = useRef(false);
  const roundStartedAtRef = useRef<number | null>(null);
  const roundRemainingMsRef = useRef(0);
  const roundTimerStartedAtRef = useRef<number | null>(null);
  const pauseStartedAtRef = useRef<number | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const totalRemainingMsRef = useRef(session.totalTimeLimitMs);
  const totalTimerStartedAtRef = useRef<number | null>(null);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);
  const enteredDigitsRef = useRef<number[]>([]);
  const isInputReadyRef = useRef(false);
  const finishSessionDueToTimeRef = useRef<() => void>(() => undefined);
  const speechPlaybackIdRef = useRef(0);
  const audioPreloadPromiseRef = useRef<Promise<boolean> | null>(null);

  const currentProblem = sessionProblems[Math.min(problemIndex, sessionProblems.length - 1)];
  const mode = currentProblem.mode;
  const expectedDigits = currentProblem.answerSequence;
  const inputLocked = isPaused || stage !== 'playing' || !isInputReady || !!outcome;
  const remainingCount = getRemainingDigitSpanProblemCount(sessionProblems, problemIndex, stage);

  useEffect(() => {
    setActiveAttentionResultOrderNo(
      'memory',
      stage === 'playing' && !isPaused ? problemIndex + 1 : null,
    );

    return () => setActiveAttentionResultOrderNo('memory', null);
  }, [isPaused, problemIndex, stage]);

  useEffect(() => {
    isInputReadyRef.current = isInputReady;
  }, [isInputReady]);

  useEffect(() => {
    if (stage !== 'playing') {
      return;
    }

    logDigitSpanCurrentBackendAnswer(currentProblem, problemIndex);
  }, [currentProblem, problemIndex, stage]);

  const clearRoundTimer = useCallback(() => {
    if (roundTimerRef.current) {
      clearTimeout(roundTimerRef.current);
      roundTimerRef.current = null;
    }
    roundTimerStartedAtRef.current = null;
  }, []);

  const pauseRoundTimer = useCallback(() => {
    if (roundTimerRef.current) {
      clearTimeout(roundTimerRef.current);
      roundTimerRef.current = null;
    }

    if (roundTimerStartedAtRef.current !== null) {
      roundRemainingMsRef.current = Math.max(
        roundRemainingMsRef.current - (Date.now() - roundTimerStartedAtRef.current),
        0,
      );
      roundTimerStartedAtRef.current = null;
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
    const audioCleanup = audioCleanupRef.current;
    audioCleanupRef.current = null;

    if (audioCleanup) {
      audioCleanup();
    } else {
      stopAndRemoveAudioPlayer(audioPlayerRef.current);
    }
    audioPlayerRef.current = null;

    const runtime = globalThis as SpeechRuntime;
    runtime.speechSynthesis?.cancel();
  }, []);

  useFocusEffect(
    useCallback(() => {
      return () => {
        stopSpeechPlayback();
      };
    }, [stopSpeechPlayback]),
  );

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

  const preloadProblemAudio = useCallback(() => {
    if (audioPreloadPromiseRef.current) {
      return audioPreloadPromiseRef.current;
    }

    audioPreloadPromiseRef.current = preloadAudioSources(
      sessionProblems
        .map((problem) => problem.audioUrl)
        .filter((audioUrl): audioUrl is string => audioUrl.length > 0),
      {
        warnLabel: 'digit span backend problem audio',
      },
    );

    return audioPreloadPromiseRef.current;
  }, [sessionProblems]);

  useEffect(() => {
    if (stage === 'intro') {
      void preloadProblemAudio();
    }
  }, [preloadProblemAudio, stage]);

  const resetSession = useCallback(async (options: StartDigitSpanGameOptions = {}) => {
    const shouldStartPaused = options.startPaused === true;

    clearRoundTimer();
    clearAdvanceTimer();
    clearSessionTimer();
    clearSpeech();
    clearPressedTimer();
    if (!shouldStartPaused) {
      await preloadProblemAudio();
    }
    roundSettledRef.current = false;
    resultHistoryRef.current = [];
    saveAssignedTrainingGameResults('memory', []);
    gameStartedAtRef.current = Date.now();
    pauseStartedAtRef.current = null;
    roundRemainingMsRef.current = 0;
    roundTimerStartedAtRef.current = null;
    totalRemainingMsRef.current = session.totalTimeLimitMs;
    totalTimerStartedAtRef.current = null;
    setTotalRemainingMs(session.totalTimeLimitMs);
    setStage('playing');
    setProblemIndex(0);
    enteredDigitsRef.current = [];
    setEnteredDigits([]);
    setIsInputReady(false);
    setTransitionRemainingSeconds(TRANSITION_SECONDS);
    setOutcome(null);
    setPressedDigit(null);
    setIsPaused(shouldStartPaused);
    if (shouldStartPaused) {
      void preloadProblemAudio();
    }
  }, [
    clearAdvanceTimer,
    clearPressedTimer,
    clearRoundTimer,
    clearSessionTimer,
    clearSpeech,
    preloadProblemAudio,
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
        const { cleanup, player } = playAudioSourceWithCompletion(problem.audioUrl, {
          downloadFirst: true,
          fallbackMs: Math.max(
            sequence.length * DIGIT_SPEECH_GAP_MS + 1200,
            MIN_DIGIT_AUDIO_FALLBACK_MS,
          ),
          onComplete: finishSpeechPlayback,
          updateInterval: DIGIT_AUDIO_STATUS_UPDATE_INTERVAL_MS,
          warnLabel: 'digit span problem audio',
        });

        audioCleanupRef.current = cleanup;
        audioPlayerRef.current = player;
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
    (completedProblemIndex: number) => {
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

      if (completedProblemIndex >= sessionProblems.length - 1) {
        setStage('finished');
        return;
      }

      const nextProblemIndex = completedProblemIndex + 1;
      const completedProblem = sessionProblems[completedProblemIndex];
      const nextProblem = sessionProblems[nextProblemIndex];

      setProblemIndex(nextProblemIndex);
      if (completedProblem && nextProblem && completedProblem.mode !== nextProblem.mode) {
        setStage('transition');
      }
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
      clearRoundTimer();
      recordRoundResult(candidateDigits, nextOutcome);
      setOutcome(nextOutcome);
      clearAdvanceTimer();
      advanceTimerRef.current = setTimeout(() => {
        advanceAfterProblem(problemIndex);
      }, ADVANCE_AFTER_ANSWER_MS);
    },
    [
      advanceAfterProblem,
      clearAdvanceTimer,
      clearRoundTimer,
      expectedDigits,
      problemIndex,
      pauseTotalTimer,
      recordRoundResult,
    ],
  );

  const finishSessionDueToTime = useCallback(() => {
    if (isPaused || stage === 'intro' || stage === 'finished') {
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
    isPaused,
    stage,
  ]);

  useEffect(() => {
    finishSessionDueToTimeRef.current = finishSessionDueToTime;
  }, [finishSessionDueToTime]);

  const skipGame = useCallback(() => {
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

    const submittedAt = Date.now();
    const nextResults = [...resultHistoryRef.current];

    for (let index = nextResults.length; index < sessionProblems.length; index += 1) {
      const problem = sessionProblems[index];

      if (!problem) {
        continue;
      }

      nextResults.push(
        toDigitSpanProblemResult({
          candidateDigits: index === problemIndex ? enteredDigitsRef.current : [],
          durationMs: index === problemIndex && roundStartedAtRef.current != null
            ? Math.max(submittedAt - roundStartedAtRef.current, 0)
            : 0,
          gameStartedAt: gameStartedAtRef.current,
          outcome: 'failed',
          problem,
          submittedAt,
          trialStartedAt: index === problemIndex ? roundStartedAtRef.current : submittedAt,
          trialIndex: index,
        }),
      );
    }

    resultHistoryRef.current = nextResults;
    saveAssignedTrainingGameResults('memory', nextResults);
    enteredDigitsRef.current = [];
    setEnteredDigits([]);
    setOutcome(null);
    setIsPaused(false);
    setStage('finished');
  }, [
    clearAdvanceTimer,
    clearPressedTimer,
    clearRoundTimer,
    clearSpeech,
    pauseTotalTimer,
    problemIndex,
    sessionProblems,
    stage,
  ]);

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
  };

  const pauseGame = useCallback(() => {
    if (isPaused || stage !== 'playing' || outcome) {
      return;
    }

    pauseRoundTimer();
    clearAdvanceTimer();
    clearPressedTimer();
    if (!isInputReady) {
      clearSpeech();
    }
    pauseTotalTimer();
    setPressedDigit(null);
    pauseStartedAtRef.current = Date.now();
    setIsPaused(true);
  }, [
    clearAdvanceTimer,
    clearPressedTimer,
    clearSpeech,
    isInputReady,
    isPaused,
    outcome,
    pauseTotalTimer,
    pauseRoundTimer,
    stage,
  ]);

  const resumeGame = useCallback(async () => {
    if (stage !== 'playing' || outcome) {
      return;
    }

    const pauseStartedAt = pauseStartedAtRef.current;
    if (pauseStartedAt !== null) {
      const pauseDurationMs = Date.now() - pauseStartedAt;
      if (roundStartedAtRef.current !== null) {
        roundStartedAtRef.current += pauseDurationMs;
      }
      if (gameStartedAtRef.current !== null) {
        gameStartedAtRef.current += pauseDurationMs;
      }
    }
    pauseStartedAtRef.current = null;
    if (!isInputReady) {
      await preloadProblemAudio();
    }
    setIsPaused(false);
    if (isInputReady) {
      startTotalTimer();
      roundTimerRef.current = setTimeout(() => {
        if (!roundSettledRef.current) {
          roundSettledRef.current = true;
          pauseTotalTimer();
          recordRoundResult(enteredDigitsRef.current, 'failed');
          setOutcome('failed');
        }

        advanceAfterProblem(problemIndex);
      }, Math.max(roundRemainingMsRef.current, 0));
      roundTimerStartedAtRef.current = Date.now();
    }
  }, [
    advanceAfterProblem,
    isInputReady,
    outcome,
    pauseTotalTimer,
    problemIndex,
    preloadProblemAudio,
    recordRoundResult,
    stage,
    startTotalTimer,
  ]);

  useEffect(() => {
    const pauseForAppBackground = () => {
      pauseGame();
    };

    const stateSubscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState !== 'active') {
        pauseForAppBackground();
      }
    });
    const blurSubscription = AppState.addEventListener('blur', pauseForAppBackground);

    return () => {
      stateSubscription.remove();
      blurSubscription.remove();
    };
  }, [pauseGame]);

  const handleDeletePress = () => {
    if (inputLocked || enteredDigits.length === 0) {
      return;
    }

    const nextDigits = enteredDigits.slice(0, -1);
    enteredDigitsRef.current = nextDigits;
    setEnteredDigits(nextDigits);
  };

  const handleCheckPress = () => {
    if (inputLocked || enteredDigits.length !== expectedDigits.length) {
      return;
    }

    settleRound(enteredDigits);
  };

  const startTransitionRound = useCallback(() => {
    if (stage !== 'transition') {
      return;
    }

    setStage('playing');
  }, [stage]);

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
    if (stage !== 'playing' || isPaused || isInputReadyRef.current) {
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
      roundRemainingMsRef.current = currentProblem.dwellMs;
      setIsInputReady(true);
      startTotalTimer();
      roundTimerRef.current = setTimeout(() => {
        if (!roundSettledRef.current) {
          roundSettledRef.current = true;
          pauseTotalTimer();
          recordRoundResult(enteredDigitsRef.current, 'failed');
          setOutcome('failed');
        }

        advanceAfterProblem(problemIndex);
      }, currentProblem.dwellMs);
      roundTimerStartedAtRef.current = Date.now();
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
    isPaused,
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
    handleCheckPress,
    handleDeletePress,
    handleDigitPress,
    inputLocked,
    isInputReady,
    isPaused,
    isSpeaking,
    layoutTimer: {
      question: {
        durationMs: currentProblem.dwellMs,
        isRunning: stage === 'playing' && !isPaused && isInputReady && !outcome,
        resetKey: currentProblem.id,
      },
      total: {
        durationMs: totalRemainingMs,
        isRunning: stage === 'playing' && !isPaused && isInputReady && !outcome,
        resetKey: `digit-span-session-${stage}-${mode}-${problemIndex}-${totalRemainingMs}`,
      },
    },
    mode,
    outcome,
    pressedDigit,
    remainingCount,
    pauseGame,
    resetSession,
    resumeGame,
    skipGame,
    startGame: resetSession,
    startTransitionRound,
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
  if (problems.length === 0) {
    throw new Error('DIGIT_SPAN: backend questions are empty.');
  }

  logDigitSpanBackendAnswers(problems);

  return {
    problems,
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

function logDigitSpanBackendAnswers(problems: readonly Problem[]) {
  if (!__DEV__) {
    return;
  }

  // eslint-disable-next-line no-console -- Temporary debug log requested to verify backend answers.
  console.log(
    '[student-app][digit-span] backend answers',
    problems.map((problem, index) => ({
      answerSequence: problem.answerSequence,
      audioUrl: problem.audioUrl,
      digitSequence: problem.sequence,
      id: problem.id,
      mode: problem.mode,
      order: problem.order,
      problemIndex: index,
    })),
  );
}

function logDigitSpanCurrentBackendAnswer(problem: Problem, problemIndex: number) {
  if (!__DEV__) {
    return;
  }

  // eslint-disable-next-line no-console -- Temporary debug log requested to verify backend answers.
  console.log('[student-app][digit-span] current backend answer', {
    answerSequence: problem.answerSequence,
    audioUrl: problem.audioUrl,
    digitSequence: problem.sequence,
    id: problem.id,
    mode: problem.mode,
    order: problem.order,
    problemIndex,
  });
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
  const orderStartedAt = trialStartedAt ?? submittedAt;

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
      orderStartedAt: toBackendTimestamp(orderStartedAt),
      orderSubmittedAt: toBackendTimestamp(submittedAt),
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
  problemIndex: number,
  stage: Stage,
) {
  if (stage === 'finished') {
    return 0;
  }

  if (stage === 'intro') {
    return sessionProblems.length;
  }

  return Math.max(sessionProblems.length - problemIndex, 0);
}
