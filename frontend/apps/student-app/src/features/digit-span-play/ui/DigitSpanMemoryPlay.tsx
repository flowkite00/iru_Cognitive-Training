import { useCallback, useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';

import type { GameMode } from '../model/types';
import type { UseDigitSpanMemoryPlayResult } from '../model/useDigitSpanMemoryPlay';

type GameSize = {
  height: number;
  width: number;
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
const RESPONSIVE_BASE_HEIGHT = 620;
const MIN_UI_SCALE = 0.72;
const MAX_UI_SCALE = 1.22;

const INTRO_TEXT = {
  area: '기억력',
  title: '숫자 따라 말하기',
  description: '들려주는 숫자를 순서대로 기억해서 누르고, 다음에는 거꾸로 눌러요.',
  start: '시작하기',
} as const;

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

export function DigitSpanMemoryPlay({
  currentProblem,
  enteredDigits,
  expectedDigits,
  handleDeletePress,
  handleDigitPress,
  inputLocked,
  isSpeaking,
  mode,
  outcome,
  pressedDigit,
  resetSession,
  startGame,
  stage,
  transitionRemainingSeconds,
}: UseDigitSpanMemoryPlayResult) {
  const [gameSize, setGameSize] = useState<GameSize>({ height: 0, width: 0 });
  const responsiveStyles = useMemo(() => createResponsiveStyles(gameSize), [gameSize]);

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

  if (stage === 'intro') {
    return (
      <View
        onLayout={handleGameLayout}
        style={[styles.gameShell, responsiveStyles.gameShell]}
      >
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{INTRO_TEXT.area}</Text>
          <Text style={styles.title}>{INTRO_TEXT.title}</Text>
          <Text style={styles.description}>{INTRO_TEXT.description}</Text>

          <Pressable
            accessibilityLabel="start digit span session"
            accessibilityRole="button"
            onPress={startGame}
            style={({ pressed }) => [
              styles.startButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.startButtonText}>{INTRO_TEXT.start}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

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
            <Pressable
              accessibilityLabel="delete last digit"
              accessibilityRole="button"
              disabled={inputLocked || enteredDigits.length === 0}
              onPress={handleDeletePress}
              style={({ pressed }) => [
                styles.deleteButton,
                responsiveStyles.deleteButton,
                (inputLocked || enteredDigits.length === 0) && styles.digitButtonDisabled,
                pressed && !inputLocked && enteredDigits.length > 0 && styles.buttonPressed,
              ]}
            >
              <Text style={[styles.deleteButtonText, responsiveStyles.deleteButtonText]}>
                지우기
              </Text>
            </Pressable>
          </View>
        </View>

        {stage === 'transition' ? (
          <View style={[styles.overlay, responsiveStyles.overlay]}>
            <Text style={[styles.overlayTitle, responsiveStyles.overlayTitle]}>
              이제 반대로 눌러요
            </Text>
            <Text style={[styles.overlayBody, responsiveStyles.overlayBody]}>
              들은 숫자를 거꾸로 기억해서 눌러주세요.
            </Text>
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
              onPress={resetSession}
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
    deleteButton: {
      borderRadius: scaleValue(12, scale),
      borderWidth: Math.max(2, scaleValue(2, scale)),
      height: scaleValue(66, scale),
      shadowRadius: scaleValue(7, scale),
      width: keypadGridWidth,
    },
    deleteButtonText: {
      fontSize: scaleValue(24, scale),
    },
    gameShell: {
      padding: scaleValue(10, scale),
    },
    introArea: {
      fontSize: scaleValue(18, scale),
    },
    introContent: {
      borderRadius: scaleValue(20, scale),
      paddingHorizontal: scaleValue(28, scale),
      paddingVertical: scaleValue(24, scale),
    },
    introDescription: {
      fontSize: scaleValue(18, scale),
      lineHeight: scaleValue(27, scale),
      marginBottom: scaleValue(24, scale),
    },
    introTitle: {
      fontSize: scaleValue(32, scale),
      marginBottom: scaleValue(12, scale),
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
    overlayBody: {
      fontSize: scaleValue(16, scale),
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
    startButton: {
      borderRadius: scaleValue(12, scale),
      minWidth: scaleValue(150, scale),
      paddingHorizontal: scaleValue(22, scale),
      paddingVertical: scaleValue(13, scale),
    },
    startButtonText: {
      fontSize: scaleValue(17, scale),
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
  areaText: {
    color: '#6b9d3e',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 8,
  },
  centerContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  demoCircle: {
    alignItems: 'center',
    borderColor: '#242424',
    borderRadius: 999,
    borderWidth: 2,
    height: 84,
    justifyContent: 'center',
    width: 84,
  },
  demoCircleText: {
    color: '#242424',
    fontSize: 24,
    fontWeight: '900',
  },
  demoRow: {
    flexDirection: 'row',
    gap: 24,
    marginBottom: 28,
  },
  description: {
    color: '#4d4d4d',
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 26,
    marginBottom: 24,
    maxWidth: 620,
    textAlign: 'center',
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
  deleteButton: {
    alignItems: 'center',
    backgroundColor: '#f7fbff',
    borderColor: '#8eb1cf',
    borderRadius: 12,
    borderWidth: 2,
    elevation: 4,
    height: 66,
    justifyContent: 'center',
    shadowColor: '#6e93b1',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 7,
    width: KEYPAD_GRID_WIDTH,
  },
  deleteButtonText: {
    color: '#31536d',
    fontSize: 24,
    fontWeight: '900',
  },
  gameShell: {
    flex: 1,
    overflow: 'hidden',
    padding: 10,
  },
  introArea: {
    color: '#6d91ad',
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 8,
    textAlign: 'center',
  },
  introContent: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderColor: 'rgba(139, 178, 207, 0.34)',
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    marginTop: '8%',
    maxWidth: 640,
    paddingHorizontal: 28,
    paddingVertical: 24,
  },
  introDescription: {
    color: '#4b5560',
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 27,
    marginBottom: 24,
    textAlign: 'center',
  },
  introTitle: {
    color: '#253b4c',
    fontSize: 32,
    fontWeight: '900',
    marginBottom: 12,
    textAlign: 'center',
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
  overlayBody: {
    color: '#4d5e70',
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
    marginTop: 8,
    textAlign: 'center',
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
  startButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 14,
    justifyContent: 'center',
    minWidth: 180,
    paddingHorizontal: 28,
    paddingVertical: 15,
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  title: {
    color: '#242424',
    fontSize: 32,
    fontWeight: '900',
    marginBottom: 12,
    textAlign: 'center',
  },
});
