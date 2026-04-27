import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

type Level = 1 | 2 | 3 | 4 | 5;
type GameMode = 'forward' | 'backward';
type Stage = 'playing' | 'transition' | 'finished';
type RoundOutcome = 'failed' | 'success' | null;

type ModeConfig = {
  digitCount: number;
  dwellRangeSeconds: readonly [number, number];
  roundCount: number;
};

type Problem = {
  dwellMs: number;
  id: string;
  mode: GameMode;
  sequence: number[];
};

type GameSize = {
  height: number;
  width: number;
};

type SessionProblems = Record<GameMode, Problem[]>;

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

const DIGIT_ROWS = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
] as const;
const DIGIT_BUTTON_WIDTH = 134;
const DIGIT_BUTTON_HEIGHT = 88;
const KEYPAD_GAP = 16;
const KEYPAD_GRID_WIDTH = DIGIT_BUTTON_WIDTH * 3 + KEYPAD_GAP * 2;
const RESPONSIVE_BASE_WIDTH = 560;
const RESPONSIVE_BASE_HEIGHT = 520;
const MIN_UI_SCALE = 0.72;
const MAX_UI_SCALE = 1.22;
const MODE_DURATION_MS = 90_000;
const TRANSITION_SECONDS = 3;
const DIGIT_SPEECH_GAP_MS = 720;
const HIGHLIGHT_HOLD_MS = 180;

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

const MODE_TEXT: Record<
  GameMode,
  {
    done: string;
    input: string;
  }
> = {
  forward: {
    done: '순서대로 완료',
    input: '들리는 순서대로 눌러보아요',
  },
  backward: {
    done: '거꾸로 완료',
    input: '반대로 눌러보아요',
  },
};

export function DigitSpanMemoryGame() {
  const [level, setLevel] = useState<Level>(1);
  const [sessionSeed, setSessionSeed] = useState(() => createSeed());
  const [stage, setStage] = useState<Stage>('playing');
  const [mode, setMode] = useState<GameMode>('forward');
  const [problemIndex, setProblemIndex] = useState(0);
  const [enteredDigits, setEnteredDigits] = useState<number[]>([]);
  const [transitionRemainingSeconds, setTransitionRemainingSeconds] = useState(TRANSITION_SECONDS);
  const [outcome, setOutcome] = useState<RoundOutcome>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [pressedDigit, setPressedDigit] = useState<number | null>(null);
  const [gameSize, setGameSize] = useState<GameSize>({ height: 0, width: 0 });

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
  const responsiveStyles = useMemo(() => createResponsiveStyles(gameSize), [gameSize]);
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

  const handleGameLayout = useCallback((event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;
    const nextHeight = Math.round(height);
    const nextWidth = Math.round(width);

    setGameSize((current) =>
      current.height === nextHeight && current.width === nextWidth
        ? current
        : { height: nextHeight, width: nextWidth },
    );
  }, []);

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

  return (
    <View
      onLayout={handleGameLayout}
      style={[styles.gameShell, responsiveStyles.gameShell]}
    >
      <View style={[styles.board, responsiveStyles.board]}>
        <View style={[styles.boardHeader, responsiveStyles.boardHeader]}>
          <Text style={[styles.inputLabel, responsiveStyles.inputLabel]}>
            {outcome
              ? outcome === 'success'
                ? MODE_TEXT[mode].done
                : '다음 문제로 이동'
              : isSpeaking
                ? '집중해서 숫자를 들어보아요'
                : MODE_TEXT[mode].input}
          </Text>
        </View>

        <View style={[styles.answerSlots, responsiveStyles.answerSlots]}>
          {expectedDigits.map((_, index) => {
            const digit = enteredDigits[index];

            return (
              <View
                key={`${currentProblem.id}-slot-${index}`}
                style={[
                  styles.answerSlot,
                  responsiveStyles.answerSlot,
                  digit !== undefined && styles.answerSlotFilled,
                  outcome === 'success' && styles.answerSlotSuccess,
                  outcome === 'failed' && styles.answerSlotFailed,
                ]}
              >
                <Text style={[styles.answerSlotText, responsiveStyles.answerSlotText]}>
                  {digit ?? ''}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={[styles.keypadFrame, responsiveStyles.keypadFrame]}>
          <View style={[styles.keypad, responsiveStyles.keypad]}>
            {DIGIT_ROWS.map((row) => (
              <View
                key={row.join('-')}
                style={[styles.keypadRow, responsiveStyles.keypadRow]}
              >
                {row.map((digit) => {
                  const active = pressedDigit === digit;

                  return (
                    <Pressable
                      accessibilityLabel={`digit ${digit}`}
                      accessibilityRole="button"
                      disabled={inputLocked}
                      key={digit}
                      onPress={() => handleDigitPress(digit)}
                      style={({ pressed }) => [
                        styles.digitButton,
                        responsiveStyles.digitButton,
                        active && styles.digitButtonActive,
                        inputLocked && styles.digitButtonDisabled,
                        pressed && !inputLocked && styles.buttonPressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.digitText,
                          responsiveStyles.digitText,
                          active && styles.digitTextActive,
                        ]}
                      >
                        {digit}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>

        {stage === 'transition' ? (
          <View style={[styles.overlay, responsiveStyles.overlay]}>
            <Text style={[styles.overlayCount, responsiveStyles.overlayCount]}>
              {transitionRemainingSeconds}
            </Text>
          </View>
        ) : null}

        {stage === 'finished' ? (
          <View style={[styles.overlay, responsiveStyles.overlay]}>
            <Text style={[styles.overlayTitle, responsiveStyles.overlayTitle]}>세션 종료</Text>
            <Pressable
              accessibilityLabel="restart digit span session"
              accessibilityRole="button"
              onPress={() => resetSession(level)}
              style={({ pressed }) => [
                styles.restartButton,
                responsiveStyles.restartButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={[styles.restartButtonText, responsiveStyles.restartButtonText]}>
                다시 시작
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function createSessionProblems(level: Level, seed: number): SessionProblems {
  return {
    forward: createProblemsForMode(level, 'forward', seed + 11),
    backward: createProblemsForMode(level, 'backward', seed + 97),
  };
}

function createProblemsForMode(level: Level, mode: GameMode, seed: number): Problem[] {
  const config = LEVEL_CONFIGS[level][mode];
  const dwellMs = getDwellMs(config);

  return Array.from({ length: config.roundCount }, (_, index) => ({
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

function createResponsiveStyles(size: GameSize) {
  const availableWidth = Math.max(size.width - 20, 1);
  const availableHeight = Math.max(size.height - 20, 1);
  const rawScale =
    size.width > 0 && size.height > 0
      ? Math.min(availableWidth / RESPONSIVE_BASE_WIDTH, availableHeight / RESPONSIVE_BASE_HEIGHT)
      : 1;
  const scale = clamp(rawScale, MIN_UI_SCALE, MAX_UI_SCALE);
  const digitButtonWidth = scaleValue(DIGIT_BUTTON_WIDTH, scale);
  const digitButtonHeight = scaleValue(DIGIT_BUTTON_HEIGHT, scale);
  const keypadGap = scaleValue(KEYPAD_GAP, scale);
  const keypadGridWidth = digitButtonWidth * 3 + keypadGap * 2;

  return {
    answerSlot: {
      borderRadius: scaleValue(10, scale),
      height: scaleValue(60, scale),
      width: scaleValue(64, scale),
    },
    answerSlotText: {
      fontSize: scaleValue(28, scale),
    },
    answerSlots: {
      gap: scaleValue(14, scale),
      minHeight: scaleValue(68, scale),
      width: keypadGridWidth,
    },
    board: {
      borderRadius: scaleValue(14, scale),
      gap: scaleValue(14, scale),
      marginTop: 0,
      paddingHorizontal: scaleValue(18, scale),
      paddingVertical: scaleValue(8, scale),
    },
    boardHeader: {
      minHeight: scaleValue(42, scale),
      paddingHorizontal: scaleValue(12, scale),
      paddingVertical: scaleValue(2, scale),
    },
    digitButton: {
      borderRadius: scaleValue(12, scale),
      borderWidth: Math.max(2, scaleValue(2, scale)),
      height: digitButtonHeight,
      shadowRadius: scaleValue(7, scale),
      width: digitButtonWidth,
    },
    digitText: {
      fontSize: scaleValue(40, scale),
    },
    gameShell: {
      padding: scaleValue(10, scale),
    },
    inputLabel: {
      fontSize: scaleValue(30, scale),
    },
    keypad: {
      gap: keypadGap,
      width: keypadGridWidth,
    },
    keypadFrame: {
      borderRadius: scaleValue(20, scale),
      paddingHorizontal: scaleValue(18, scale),
      paddingVertical: scaleValue(12, scale),
    },
    keypadRow: {
      gap: keypadGap,
    },
    overlay: {
      borderRadius: scaleValue(14, scale),
      minWidth: scaleValue(260, scale),
      paddingHorizontal: scaleValue(28, scale),
      paddingVertical: scaleValue(22, scale),
    },
    overlayCount: {
      fontSize: scaleValue(44, scale),
      marginTop: scaleValue(8, scale),
    },
    overlayTitle: {
      fontSize: scaleValue(24, scale),
    },
    restartButton: {
      borderRadius: scaleValue(8, scale),
      marginTop: scaleValue(16, scale),
      minWidth: scaleValue(120, scale),
      paddingHorizontal: scaleValue(16, scale),
      paddingVertical: scaleValue(10, scale),
    },
    restartButtonText: {
      fontSize: scaleValue(15, scale),
    },
  };
}

function scaleValue(value: number, scale: number) {
  return Math.round(value * scale);
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

const styles = StyleSheet.create({
  answerSlot: {
    alignItems: 'center',
    backgroundColor: '#fbfdff',
    borderColor: '#bdd3e5',
    borderRadius: 10,
    borderWidth: 2,
    elevation: 2,
    height: 60,
    justifyContent: 'center',
    shadowColor: '#7da7c7',
    shadowOffset: { height: 2, width: 0 },
    shadowOpacity: 0.14,
    shadowRadius: 4,
    width: 64,
  },
  answerSlotFailed: {
    backgroundColor: '#fff0ef',
    borderColor: '#e38179',
  },
  answerSlotFilled: {
    backgroundColor: '#fff4dc',
    borderColor: '#d5a655',
  },
  answerSlotSuccess: {
    backgroundColor: '#edf8e7',
    borderColor: '#79a95a',
  },
  answerSlotText: {
    color: '#242424',
    fontSize: 28,
    fontWeight: '900',
  },
  answerSlots: {
    alignItems: 'center',
    flexDirection: 'row',
    flexShrink: 0,
    gap: 14,
    justifyContent: 'center',
    minHeight: 68,
    width: KEYPAD_GRID_WIDTH,
  },
  board: {
    alignItems: 'center',
    backgroundColor: 'transparent',
    borderRadius: 14,
    borderWidth: 0,
    flex: 1,
    gap: 14,
    justifyContent: 'flex-start',
    marginTop: 0,
    overflow: 'hidden',
    paddingHorizontal: 18,
    paddingVertical: 8,
    position: 'relative',
  },
  boardHeader: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.44)',
    borderColor: 'rgba(139, 178, 207, 0.26)',
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 2,
    width: '100%',
  },
  buttonPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.98 }],
  },
  digitButton: {
    alignItems: 'center',
    backgroundColor: '#fff0d8',
    borderColor: '#d3a15e',
    borderRadius: 12,
    borderWidth: 2,
    elevation: 5,
    height: DIGIT_BUTTON_HEIGHT,
    justifyContent: 'center',
    shadowColor: '#9c6b33',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.24,
    shadowRadius: 7,
    width: DIGIT_BUTTON_WIDTH,
  },
  digitButtonActive: {
    backgroundColor: '#ffe19d',
    borderColor: '#9f6a22',
    shadowColor: '#f1bd54',
    shadowOpacity: 0.36,
  },
  digitButtonDisabled: {
    opacity: 0.56,
  },
  digitText: {
    color: '#6f4117',
    fontSize: 40,
    fontWeight: '900',
  },
  digitTextActive: {
    color: '#51300e',
  },
  gameShell: {
    flex: 1,
    overflow: 'hidden',
    padding: 10,
  },
  inputLabel: {
    color: '#253b4c',
    fontSize: 30,
    fontWeight: '900',
    textAlign: 'center',
  },
  keypad: {
    alignItems: 'center',
    flexDirection: 'column',
    gap: KEYPAD_GAP,
    width: KEYPAD_GRID_WIDTH,
  },
  keypadFrame: {
    alignItems: 'center',
    borderRadius: 20,
    justifyContent: 'center',
    marginTop: 0,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: KEYPAD_GAP,
  },
  overlay: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderColor: '#242424',
    borderRadius: 14,
    borderWidth: 2,
    justifyContent: 'center',
    minWidth: 260,
    paddingHorizontal: 28,
    paddingVertical: 22,
    position: 'absolute',
    top: '28%',
    zIndex: 10,
  },
  overlayCount: {
    color: '#31536d',
    fontSize: 44,
    fontWeight: '900',
    marginTop: 8,
  },
  overlayTitle: {
    color: '#242424',
    fontSize: 24,
    fontWeight: '900',
    textAlign: 'center',
  },
  restartButton: {
    alignItems: 'center',
    backgroundColor: '#6d91ad',
    borderRadius: 8,
    justifyContent: 'center',
    marginTop: 16,
    minWidth: 120,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  restartButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
  },
});
