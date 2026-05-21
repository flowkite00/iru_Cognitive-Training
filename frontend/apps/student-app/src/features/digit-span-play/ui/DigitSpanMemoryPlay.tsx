import { Image } from 'expo-image';
import { useCallback, useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, Text, View } from 'react-native';

import digitBoardImage from '@/assets/images/digit-span/board.png';
import digitEightImage from '@/assets/images/digit-span/eight.png';
import digitFiveImage from '@/assets/images/digit-span/five.png';
import digitFourImage from '@/assets/images/digit-span/four.png';
import digitNineImage from '@/assets/images/digit-span/nine.png';
import digitOneImage from '@/assets/images/digit-span/one.png';
import digitSevenImage from '@/assets/images/digit-span/seven.png';
import digitSixImage from '@/assets/images/digit-span/six.png';
import digitThreeImage from '@/assets/images/digit-span/three.png';
import digitTwoImage from '@/assets/images/digit-span/two.png';
import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import leftArrowImage from '@/assets/images/left_arrow.png';
import rightArrowImage from '@/assets/images/right_arrow.png';

import { styles } from './DigitSpanMemoryShared.styles';
import type { UseDigitSpanMemoryPlayResult } from '../model/useDigitSpanMemoryPlay';

type DigitSpanMemoryPlayProps = UseDigitSpanMemoryPlayResult & {
  startPractice?: () => void;
};

type GameSize = {
  height: number;
  width: number;
};

const DIGIT_ROWS = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
] as const;
const DIGIT_IMAGES = {
  1: digitOneImage,
  2: digitTwoImage,
  3: digitThreeImage,
  4: digitFourImage,
  5: digitFiveImage,
  6: digitSixImage,
  7: digitSevenImage,
  8: digitEightImage,
  9: digitNineImage,
} as const;
const DIGIT_BUTTON_WIDTH = 184;
const DIGIT_BUTTON_HEIGHT = 132;
const KEYPAD_GAP = 0;
const RESPONSIVE_BASE_WIDTH = 560;
const RESPONSIVE_BASE_HEIGHT = 620;
const MIN_UI_SCALE = 0.72;
const MAX_UI_SCALE = 1.22;

const INTRO_TEXT = {
  area: '',
  title: '숫자 순서 기억하기',
  description: '처음에는 순서대로, 다음에는 거꾸로 눌러요.',
  start: '시작하기',
} as const;

export function DigitSpanMemoryPlay({
  currentProblem,
  enteredDigits,
  expectedDigits,
  handleCheckPress,
  handleDeletePress,
  handleDigitPress,
  inputLocked,
  pressedDigit,
  startGame,
  startPractice,
  startTransitionRound,
  stage,
}: DigitSpanMemoryPlayProps) {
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

  if (stage === 'finished') {
    return <View style={styles.gameShell} />;
  }

  if (stage === 'intro') {
    return (
      <View
        onLayout={handleGameLayout}
        style={[styles.gameShell, responsiveStyles.gameShell]}
      >
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{INTRO_TEXT.area}</Text>
          <Text style={styles.title}>{INTRO_TEXT.title}</Text>

          <DigitIntroDemo />

          <View style={styles.introButtonRow}>
            {startPractice ? (
              <Pressable
                accessibilityRole="button"
                onPress={startPractice}
                style={({ pressed }) => [styles.arrowButton, pressed && styles.buttonPressed]}
              >
                <Image
                  contentFit="contain"
                  pointerEvents="none"
                  source={leftArrowImage}
                  style={styles.arrowButtonImage}
                />
                <Text style={styles.arrowButtonLabel}>연습문제</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityLabel="start digit span session"
              accessibilityRole="button"
              onPress={() => startGame()}
              style={({ pressed }) => [
                styles.arrowButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Image
                contentFit="contain"
                pointerEvents="none"
                source={rightArrowImage}
                style={styles.arrowButtonImage}
              />
              <Text style={styles.arrowButtonLabel}>{INTRO_TEXT.start}</Text>
            </Pressable>
          </View>
        </View>
      </View>
  );
}

function DigitIntroDemo() {
  return (
    <View style={styles.demoStack}>
      <DigitDemoCard digits={[2, 5, 8]} step="1" title="순서대로" />
      <DigitDemoCard digits={[8, 5, 2]} step="2" title="거꾸로" />
    </View>
  );
}

function DigitDemoCard({
  digits,
  step,
  title,
}: {
  digits: readonly number[];
  step: string;
  title: string;
}) {
  return (
    <View style={styles.demoCard}>
      <Image
        contentFit="cover"
        pointerEvents="none"
        source={introIvoryPaperTextureImage}
        style={styles.demoCardBackground}
      />
      <View style={styles.demoCardHeader}>
        <View style={styles.demoStepBadge}>
          <Text style={styles.demoStepBadgeText}>{step}</Text>
        </View>
        <View>
          <Text style={styles.demoStepTitle}>{title}</Text>
        </View>
      </View>
      <View style={styles.demoNumberRow}>
        {digits.map((digit) => (
          <View key={`${title}-${digit}`} style={styles.demoCircle}>
            <Text style={styles.demoCircleText}>{digit}</Text>
          </View>
        ))}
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
          <Image
            contentFit="fill"
            pointerEvents="none"
            source={digitBoardImage}
            style={[styles.keypadBoardImage, responsiveStyles.keypadBoardImage]}
          />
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
                      <Image
                        contentFit="contain"
                        pointerEvents="none"
                        source={DIGIT_IMAGES[digit]}
                        style={styles.digitButtonImage}
                      />
                    </Pressable>
                  );
                })}
              </View>
            ))}
            <View style={[styles.practiceControlRow, responsiveStyles.practiceControlRow]}>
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
              <Pressable
                accessibilityLabel="check digit span answer"
                accessibilityRole="button"
                disabled={inputLocked || enteredDigits.length !== expectedDigits.length}
                onPress={handleCheckPress}
                style={({ pressed }) => [
                  styles.checkButton,
                  responsiveStyles.checkButton,
                  (inputLocked || enteredDigits.length !== expectedDigits.length) &&
                    styles.digitButtonDisabled,
                  pressed &&
                    !inputLocked &&
                    enteredDigits.length === expectedDigits.length &&
                    styles.buttonPressed,
                ]}
              >
            <Text style={[styles.checkButtonText, responsiveStyles.checkButtonText]}>
              확인
            </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {stage === 'transition' ? (
          <View style={[styles.overlay, responsiveStyles.overlay]}>
            <Text style={[styles.overlayTitle, responsiveStyles.overlayTitle]}>
              이제 들리는 순서를
              {'\n'}
              거꾸로 눌러보아요
            </Text>
            <Text style={[styles.overlayBody, responsiveStyles.overlayBody]}>
              준비되면 시작하기를 눌러주세요.
            </Text>
            <Pressable
              accessibilityLabel="start backward digit span"
              accessibilityRole="button"
              onPress={startTransitionRound}
              style={({ pressed }) => [
                styles.startButton,
                responsiveStyles.startButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={[styles.startButtonText, responsiveStyles.startButtonText]}>
                시작하기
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
  const controlButtonWidth = Math.floor((keypadGridWidth - keypadGap) / 2);
  const controlButtonHeight = scaleValue(66, scale);
  const controlRowTopMargin = scaleValue(22, scale);
  const digitGridHeight = digitButtonHeight * 3 + keypadGap * 2;
  const keypadGridHeight = digitGridHeight + keypadGap + controlRowTopMargin + controlButtonHeight;
  const keypadFramePaddingX = scaleValue(18, scale);
  const keypadFramePaddingY = scaleValue(12, scale);
  const boardBleedX = scaleValue(82, scale);
  const boardBleedY = scaleValue(46, scale);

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
      width: controlButtonWidth,
    },
    deleteButtonText: {
      fontSize: scaleValue(24, scale),
    },
    checkButton: {
      borderRadius: scaleValue(12, scale),
      borderWidth: Math.max(2, scaleValue(2, scale)),
      height: scaleValue(66, scale),
      shadowRadius: scaleValue(7, scale),
      width: controlButtonWidth,
    },
    checkButtonText: {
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
    keypadBoardImage: {
      height: digitGridHeight + keypadFramePaddingY * 2 + boardBleedY,
      left: -boardBleedX / 2,
      top: -boardBleedY / 2,
      width: keypadGridWidth + keypadFramePaddingX * 2 + boardBleedX,
    },
    keypadFrame: {
      borderRadius: scaleValue(20, scale),
      height: keypadGridHeight + keypadFramePaddingY * 2,
      paddingHorizontal: scaleValue(18, scale),
      paddingVertical: scaleValue(12, scale),
      width: keypadGridWidth + keypadFramePaddingX * 2,
    },
    keypadRow: {
      gap: keypadGap,
    },
    practiceControlRow: {
      gap: keypadGap,
      marginTop: controlRowTopMargin,
      width: keypadGridWidth,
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
