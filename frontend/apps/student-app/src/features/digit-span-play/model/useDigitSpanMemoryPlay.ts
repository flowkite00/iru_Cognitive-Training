import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

import type { GameMode, Level, Problem, RoundOutcome, SessionProblems, Stage } from './types';

type ModeConfig = {
  digitCount: number;
  dwellRangeSeconds: readonly [number, number];
  roundCount: number;
};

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

const MODE_DURATION_MS = 24_000;
const TRANSITION_SECONDS = 2;
const DIGIT_SPEECH_GAP_MS = 720;
const HIGHLIGHT_HOLD_MS = 180;
const DEMO_ROUND_COUNT_PER_MODE = 1;
const DEMO_DWELL_RANGE_SECONDS = [4, 6] as const;

const LEVEL_CONFIGS: Record<
  Level,
  {
    age: number;
    backward: ModeConfig;
    forward: ModeConfig;
  }
> = {
  1: {
    age: 6,
    forward: { digitCount: 3, dwellRangeSeconds: [10, 15], roundCount: 6 },
    backward: { digitCount: 2, dwellRangeSeconds: [12, 18], roundCount: 5 },
  },
  2: {
    age: 7,
    forward: { digitCount: 3, dwellRangeSeconds: [12, 18], roundCount: 5 },
    backward: { digitCount: 3, dwellRangeSeconds: [15, 25], roundCount: 4 },
  },
  3: {
    age: 8,
    forward: { digitCount: 4, dwellRangeSeconds: [15, 22], roundCount: 4 },
    backward: { digitCount: 3, dwellRangeSeconds: [20, 30], roundCount: 3 },
  },
  4: {
    age: 9,
    forward: { digitCount: 4, dwellRangeSeconds: [18, 25], roundCount: 4 },
    backward: { digitCount: 4, dwellRangeSeconds: [25, 35], roundCount: 3 },
  },
  5: {
    age: 10,
    forward: { digitCount: 5, dwellRangeSeconds: [20, 30], roundCount: 3 },
    backward: { digitCount: 4, dwellRangeSeconds: [30, 45], roundCount: 2 },
  },
};


export type UseDigitSpanMemoryPlayResult = {
  currentProblem: Problem;
  enteredDigits: number[];
  expectedDigits: number[];
  handleDigitPress: (digit: number) => void;
  inputLocked: boolean;
  isSpeaking: boolean;
  mode: GameMode;
  outcome: RoundOutcome;
  pressedDigit: number | null;
  resetSession: () => void;
  startGame: () => void;
  stage: Stage;
  transitionRemainingSeconds: number;
};

export function useDigitSpanMemoryPlay(): UseDigitSpanMemoryPlayResult {
  const [level, setLevel] = useState<Level>(1);
  const [sessionSeed, setSessionSeed] = useState(() => createSeed());
  const [stage, setStage] = useState<Stage>('intro');
  const [mode, setMode] = useState<GameMode>('forward');
  const [problemIndex, setProblemIndex] = useState(0);
  const [enteredDigits, setEnteredDigits] = useState<number[]>([]);
  const [transitionRemainingSeconds, setTransitionRemainingSeconds] = useState(TRANSITION_SECONDS);
  const [outcome, setOutcome] = useState<RoundOutcome>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [pressedDigit, setPressedDigit] = useState<number | null>(null);

  const roundTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pressedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const roundSettledRef = useRef(false);

  const sessionProblems = useMemo(
    () => createSessionProblems(level, sessionSeed),
    [level, sessionSeed],
  );
  const currentProblem =
    sessionProblems[mode][Math.min(problemIndex, sessionProblems[mode].length - 1)];
  const expectedDigits = useMemo(
    () =>
      currentProblem.mode === 'forward'
        ? currentProblem.sequence
        : [...currentProblem.sequence].reverse(),
    [currentProblem.mode, currentProblem.sequence],
  );
  const inputLocked = stage !== 'playing' || isSpeaking || !!outcome;

  const clearRoundTimer = useCallback(() => {
    if (roundTimerRef.current) {
      clearTimeout(roundTimerRef.current);
      roundTimerRef.current = null;
    }
  }, []);

  const stopSpeechPlayback = useCallback(() => {
    speechTimersRef.current.forEach((timer) => clearTimeout(timer));
    speechTimersRef.current = [];

    const runtime = globalThis as SpeechRuntime;
    runtime.speechSynthesis?.cancel();
  }, []);

  const clearSpeech = useCallback(() => {
    stopSpeechPlayback();
    setIsSpeaking(false);
  }, [stopSpeechPlayback]);

  const clearPressedTimer = useCallback(() => {
    if (pressedTimerRef.current) {
      clearTimeout(pressedTimerRef.current);
      pressedTimerRef.current = null;
    }
  }, []);

  const resetSession = useCallback(
    (nextLevel: Level) => {
      clearRoundTimer();
      clearSpeech();
      clearPressedTimer();
      roundSettledRef.current = false;
      setLevel(nextLevel);
      setSessionSeed(createSeed());
      setStage('playing');
      setMode('forward');
      setProblemIndex(0);
      setEnteredDigits([]);
      setTransitionRemainingSeconds(TRANSITION_SECONDS);
      setOutcome(null);
      setPressedDigit(null);
    },
    [clearPressedTimer, clearRoundTimer, clearSpeech],
  );

  const playSequence = useCallback(
    (sequence: number[]) => {
      stopSpeechPlayback();
      setIsSpeaking(true);

      const runtime = globalThis as SpeechRuntime;
      const Utterance = runtime.SpeechSynthesisUtterance;

      if (Platform.OS === 'web' && runtime.speechSynthesis && Utterance) {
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
          setIsSpeaking(false);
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
      clearPressedTimer();
      setIsSpeaking(false);
      setEnteredDigits([]);
      setOutcome(null);
      setPressedDigit(null);

      if (completedMode === 'forward') {
        if (completedProblemIndex >= sessionProblems.forward.length - 1) {
          setTransitionRemainingSeconds(TRANSITION_SECONDS);
          setStage('transition');
          setProblemIndex(0);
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
    [clearPressedTimer, sessionProblems, stopSpeechPlayback],
  );

  const settleRound = useCallback(
    (candidateDigits: number[]) => {
      if (roundSettledRef.current) {
        return;
      }

      roundSettledRef.current = true;
      setOutcome(areSameDigits(candidateDigits, expectedDigits) ? 'success' : 'failed');
    },
    [expectedDigits],
  );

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
    setEnteredDigits(nextDigits);

    if (nextDigits.length === expectedDigits.length) {
      settleRound(nextDigits);
    }
  };

  useEffect(() => {
    return () => {
      clearRoundTimer();
      clearPressedTimer();
      stopSpeechPlayback();
    };
  }, [clearPressedTimer, clearRoundTimer, stopSpeechPlayback]);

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
      setEnteredDigits([]);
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
    const speechStartTimer = setTimeout(() => {
      playSequence(currentProblem.sequence);
    }, 0);

    roundTimerRef.current = setTimeout(() => {
      if (!roundSettledRef.current) {
        roundSettledRef.current = true;
        setOutcome('failed');
      }

      advanceAfterProblem(currentProblem.mode, problemIndex);
    }, currentProblem.dwellMs);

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
    currentProblem.sequence,
    playSequence,
    problemIndex,
    stage,
  ]);


  const restartSession = useCallback(() => {
    resetSession(level);
  }, [level, resetSession]);

  return {
    currentProblem,
    enteredDigits,
    expectedDigits,
    handleDigitPress,
    inputLocked,
    isSpeaking,
    mode,
    outcome,
    pressedDigit,
    resetSession: restartSession,
    startGame: restartSession,
    stage,
    transitionRemainingSeconds,
  };
}

function createSessionProblems(level: Level, seed: number): SessionProblems {
  return {
    forward: createProblemsForMode(level, 'forward', seed + 11),
    backward: createProblemsForMode(level, 'backward', seed + 97),
  };
}

function createProblemsForMode(level: Level, mode: GameMode, seed: number): Problem[] {
  const config = LEVEL_CONFIGS[level][mode];
  const roundCount = Math.min(config.roundCount, DEMO_ROUND_COUNT_PER_MODE);
  const dwellMs = getDwellMs({
    ...config,
    dwellRangeSeconds: DEMO_DWELL_RANGE_SECONDS,
    roundCount,
  });

  return Array.from({ length: roundCount }, (_, index) => ({
    dwellMs,
    id: `${mode}-${level}-${seed}-${index}`,
    mode,
    sequence: createDigitSequence(config.digitCount, seed + index * 53),
  }));
}

function getDwellMs(config: ModeConfig) {
  const [minSeconds, maxSeconds] = config.dwellRangeSeconds;
  const targetMs = MODE_DURATION_MS / config.roundCount;
  const minMs = minSeconds * 1000;
  const maxMs = maxSeconds * 1000;

  return Math.max(minMs, Math.min(targetMs, maxMs));
}

function createDigitSequence(length: number, seed: number) {
  const sequence: number[] = [];
  let currentSeed = seed;

  while (sequence.length < length) {
    currentSeed = (currentSeed * 9301 + 49297) % 233280;
    const digit = 1 + Math.floor((currentSeed / 233280) * 9);
    const previousDigit = sequence[sequence.length - 1];

    if (digit !== previousDigit) {
      sequence.push(digit);
    }
  }

  return sequence;
}

function areSameDigits(left: readonly number[], right: readonly number[]) {
  return left.length === right.length && left.every((digit, index) => digit === right[index]);
}

function createSeed() {
  return Date.now() + Math.floor(Math.random() * 1000);
}
