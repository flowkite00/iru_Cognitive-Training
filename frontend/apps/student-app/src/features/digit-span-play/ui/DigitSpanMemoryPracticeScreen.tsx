import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioSource,
  type AudioStatus,
} from 'expo-audio';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, Pressable, Text, View } from 'react-native';

import digitBoardImage from '@/assets/images/digit-span/board.png';
import digitSpanBackgroundImage from '@/assets/images/digit-span/ChatGPT Image 2026년 5월 15일 오후 04_34_12.png';
import digitEightImage from '@/assets/images/digit-span/eight.png';
import digitFiveImage from '@/assets/images/digit-span/five.png';
import digitFourImage from '@/assets/images/digit-span/four.png';
import digitNineImage from '@/assets/images/digit-span/nine.png';
import digitOneImage from '@/assets/images/digit-span/one.png';
import digitSevenImage from '@/assets/images/digit-span/seven.png';
import digitSixImage from '@/assets/images/digit-span/six.png';
import digitThreeImage from '@/assets/images/digit-span/three.png';
import digitTwoImage from '@/assets/images/digit-span/two.png';
import backwardAudio from '@/assets/sounds/practice/digit-span/backward-5-3.m4a';
import backwardGuideAudio from '@/assets/sounds/practice/digit-span/backward-guide.mp3';
import forwardAudio from '@/assets/sounds/practice/digit-span/forward-1-6.m4a';
import forwardGuideAudio from '@/assets/sounds/practice/digit-span/forward-guide.mp3';
import listenGuideAudio from '@/assets/sounds/practice/digit-span/listen-and-remember.mp3';
import { preloadImageAssets } from '@/src/shared/assets';
import {
  PRACTICE_CORRECT_FEEDBACK_AUDIO,
  PRACTICE_CORRECT_FEEDBACK_TEXT,
  PRACTICE_WRONG_FEEDBACK_AUDIO,
  PRACTICE_WRONG_FEEDBACK_TEXT,
  playAudioSourceWithCompletion,
  stopAndRemoveAudioPlayer,
} from '@/src/shared/audio';
import { AssetLoadingOverlay, PracticeCompletionOverlay } from '@/src/shared/ui';
import { GameLayout } from '@/src/widgets/game-layout';

import { styles } from './DigitSpanMemoryShared.styles';
import type { GameMode } from '../model/types';

type PracticePhase = 'listen' | 'input' | 'feedback' | 'complete';

type PracticeTrial = {
  answerSequence: number[];
  audio: AudioSource;
  guide: string;
  guideAudios: AudioSource[];
  mode: GameMode;
  title: string;
};

type PracticeFeedback = {
  isCorrect: boolean;
  message: string;
  title: string;
};

const DIGIT_SPAN_GAME_ROUTE = '/games/memory/digit-span' as Href;
const AUDIO_FALLBACK_MS = 4200;
const DIGIT_BUTTON_WIDTH = 184;
const DIGIT_BUTTON_HEIGHT = 132;
const KEYPAD_GAP = 0;
const RESPONSIVE_BASE_WIDTH = 560;
const RESPONSIVE_BASE_HEIGHT = 620;
const MIN_UI_SCALE = 0.72;
const MAX_UI_SCALE = 1.22;
const FORWARD_AUDIO: AudioSource = forwardAudio;
const BACKWARD_AUDIO: AudioSource = backwardAudio;
const LISTEN_GUIDE_AUDIO: AudioSource = listenGuideAudio;
const FORWARD_GUIDE_AUDIO: AudioSource = forwardGuideAudio;
const BACKWARD_GUIDE_AUDIO: AudioSource = backwardGuideAudio;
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
const DIGIT_SPAN_PRACTICE_IMAGE_ASSETS = [
  digitSpanBackgroundImage,
  digitBoardImage,
  digitOneImage,
  digitTwoImage,
  digitThreeImage,
  digitFourImage,
  digitFiveImage,
  digitSixImage,
  digitSevenImage,
  digitEightImage,
  digitNineImage,
] as const;

const PRACTICE_TRIALS: PracticeTrial[] = [
  {
    answerSequence: [1, 6],
    audio: FORWARD_AUDIO,
    guide: '먼저 들은 숫자를 순서대로 눌러보세요.',
    guideAudios: [LISTEN_GUIDE_AUDIO, FORWARD_GUIDE_AUDIO],
    mode: 'forward',
    title: '순서대로 기억하기',
  },
  {
    answerSequence: [3, 5],
    audio: BACKWARD_AUDIO,
    guide: '이번에는 들은 숫자를 거꾸로 눌러보세요.',
    guideAudios: [BACKWARD_GUIDE_AUDIO],
    mode: 'backward',
    title: '거꾸로 기억하기',
  },
];

const KOREAN_TEXT = {
  check: '확인',
  completeBody:
    '숫자를 순서대로 누르는 방법과 거꾸로 누르는 방법을 모두 연습했어요. 이제 진짜 게임으로 돌아가볼게요.',
  completeTitle: '연습 완료',
  correctMessage: '잘했어요. 다음 숫자를 들을 때도 순서대로 기억해요.',
  correctTitle: '맞았어요!',
  delete: '지우기',
  goToNext: '다음 연습',
  guide: '숫자를 듣고 순서에 맞게 눌러요.',
  listenStatus: '숫자를 잘 들어보세요.',
  retry: '다시 해보기',
  returnToGame: '게임으로 돌아가기',
  wrongMessage:
    '다시 들어볼게요. 숫자가 나온 순서를 잘 기억하고, 거꾸로 문제는 반대로 눌러보세요.',
  wrongTitle: '다시 생각해볼게요',
} as const;

export function DigitSpanMemoryPracticeScreen() {
  const [phase, setPhase] = useState<PracticePhase>('listen');
  const [trialIndex, setTrialIndex] = useState(0);
  const [enteredDigits, setEnteredDigits] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [isFeedbackAudioComplete, setIsFeedbackAudioComplete] = useState(true);
  const [gameSize, setGameSize] = useState({ height: 0, width: 0 });
  const [arePlayAssetsReady, setArePlayAssetsReady] = useState(false);
  const [mountedAssetKeys, setMountedAssetKeys] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const audioPlayerRef = useRef<AudioPlayer | null>(null);
  const audioSubscriptionRef = useRef<ReturnType<AudioPlayer['addListener']> | null>(null);

  useFocusEffect(
    useCallback(() => {
      return () => {
        audioSubscriptionRef.current?.remove();
        audioSubscriptionRef.current = null;
        stopAndRemoveAudioPlayer(audioPlayerRef.current);
        audioPlayerRef.current = null;
      };
    }, []),
  );

  useEffect(() => {
    let isMounted = true;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const preloadPracticeAssets = () => {
      preloadImageAssets(DIGIT_SPAN_PRACTICE_IMAGE_ASSETS)
        .then((didPreload) => {
          if (!isMounted) {
            return;
          }

          if (didPreload) {
            setArePlayAssetsReady(true);
            return;
          }

          retryTimer = setTimeout(preloadPracticeAssets, 500);
        })
        .catch(() => {
          if (isMounted) {
            retryTimer = setTimeout(preloadPracticeAssets, 500);
          }
        });
    };

    preloadPracticeAssets();

    return () => {
      isMounted = false;
      if (retryTimer) {
        clearTimeout(retryTimer);
      }
    };
  }, []);

  const currentTrial = PRACTICE_TRIALS[trialIndex] ?? PRACTICE_TRIALS[0];
  const isLastTrial = trialIndex >= PRACTICE_TRIALS.length - 1;
  const areMountedAssetsReady = DIGIT_SPAN_PRACTICE_IMAGE_ASSETS.every((_asset, index) =>
    mountedAssetKeys.has(getPracticeAssetKey(index)),
  );
  const arePracticeAssetsReady = arePlayAssetsReady && areMountedAssetsReady;
  const inputLocked = phase !== 'input';
  const remainingCount =
    phase === 'complete' ? 0 : Math.max(PRACTICE_TRIALS.length - trialIndex, 0);

  const expectedDigits = currentTrial.answerSequence;
  const responsiveStyles = useMemo(() => createResponsiveStyles(gameSize), [gameSize]);

  const handleGameLayout = useCallback((event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;
    const nextHeight = Math.round(height);
    const nextWidth = Math.round(width);

    setGameSize((currentSize) =>
      currentSize.height === nextHeight && currentSize.width === nextWidth
        ? currentSize
        : { height: nextHeight, width: nextWidth },
    );
  }, []);

  const handleMountedAssetLoaded = useCallback((assetKey: string) => {
    setMountedAssetKeys((currentKeys) => {
      if (currentKeys.has(assetKey)) {
        return currentKeys;
      }

      const nextKeys = new Set(currentKeys);
      nextKeys.add(assetKey);
      return nextKeys;
    });
  }, []);

  const returnToGame = useCallback(() => {
    audioSubscriptionRef.current?.remove();
    audioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(audioPlayerRef.current);
    audioPlayerRef.current = null;
    router.replace(DIGIT_SPAN_GAME_ROUTE);
  }, []);

  const restartPractice = useCallback(() => {
    setTrialIndex(0);
    setEnteredDigits([]);
    setFeedback(null);
    setPhase('listen');
  }, []);

  const retryTrial = useCallback(() => {
    setEnteredDigits([]);
    setFeedback(null);
    setIsFeedbackAudioComplete(true);
    setPhase('listen');
  }, []);

  const completePractice = useCallback(() => {
    setFeedback(null);
    setPhase('complete');
  }, []);

  const moveToNextTrial = useCallback(() => {
    if (isLastTrial) {
      completePractice();
      return;
    }

    setTrialIndex((currentIndex) => currentIndex + 1);
    setEnteredDigits([]);
    setFeedback(null);
    setIsFeedbackAudioComplete(true);
    setPhase('listen');
  }, [completePractice, isLastTrial]);

  const showFeedback = useCallback((isCorrect: boolean) => {
    setIsFeedbackAudioComplete(false);
    setFeedback({
      isCorrect,
      message: isCorrect ? PRACTICE_CORRECT_FEEDBACK_TEXT : PRACTICE_WRONG_FEEDBACK_TEXT,
      title: isCorrect ? PRACTICE_CORRECT_FEEDBACK_TEXT : PRACTICE_WRONG_FEEDBACK_TEXT,
    });
    setPhase('feedback');
  }, []);

  const handleDigitPress = useCallback(
    (digit: number) => {
      if (inputLocked || enteredDigits.length >= expectedDigits.length) {
        return;
      }

      setEnteredDigits((currentDigits) => [...currentDigits, digit]);
    },
    [enteredDigits.length, expectedDigits.length, inputLocked],
  );

  const handleDeletePress = useCallback(() => {
    if (inputLocked || enteredDigits.length === 0) {
      return;
    }

    setEnteredDigits((currentDigits) => currentDigits.slice(0, -1));
  }, [enteredDigits.length, inputLocked]);

  const handleCheckPress = useCallback(() => {
    if (inputLocked || enteredDigits.length !== expectedDigits.length) {
      return;
    }

    showFeedback(areSameDigits(enteredDigits, expectedDigits));
  }, [enteredDigits, expectedDigits, inputLocked, showFeedback]);

  useEffect(() => {
    audioSubscriptionRef.current?.remove();
    audioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(audioPlayerRef.current);
    audioPlayerRef.current = null;

    if (!arePracticeAssetsReady || phase !== 'listen') {
      return undefined;
    }

    let isCleanedUp = false;
    let didComplete = false;
    let clipFallbackTimeout: ReturnType<typeof setTimeout> | null = null;
    let audioIndex = 0;
    const audioQueue = [...currentTrial.guideAudios, currentTrial.audio];

    const completeListening = () => {
      if (didComplete || isCleanedUp) {
        return;
      }

      didComplete = true;
      audioSubscriptionRef.current?.remove();
      audioSubscriptionRef.current = null;
      stopAndRemoveAudioPlayer(audioPlayerRef.current);
      audioPlayerRef.current = null;
      setPhase('input');
    };

    const clearCurrentClip = () => {
      if (clipFallbackTimeout) {
        clearTimeout(clipFallbackTimeout);
        clipFallbackTimeout = null;
      }

      audioSubscriptionRef.current?.remove();
      audioSubscriptionRef.current = null;
      stopAndRemoveAudioPlayer(audioPlayerRef.current);
      audioPlayerRef.current = null;
    };

    const playNextAudio = () => {
      if (isCleanedUp || didComplete) {
        return;
      }

      clearCurrentClip();
      const audioSource = audioQueue[audioIndex];
      audioIndex += 1;

      if (!audioSource) {
        completeListening();
        return;
      }

      const player = createAudioPlayer(audioSource, {
        downloadFirst: true,
        keepAudioSessionActive: true,
        updateInterval: 200,
      });

      audioSubscriptionRef.current = player.addListener(
        'playbackStatusUpdate',
        (status: AudioStatus) => {
          if (
            status.didJustFinish ||
            (status.duration > 0 && status.currentTime >= status.duration)
          ) {
            playNextAudio();
          }
        },
      );
      audioPlayerRef.current = player;
      player.play();
      clipFallbackTimeout = setTimeout(playNextAudio, AUDIO_FALLBACK_MS);
    };

    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    });

    playNextAudio();

    return () => {
      isCleanedUp = true;
      clearCurrentClip();
    };
  }, [arePracticeAssetsReady, currentTrial.audio, currentTrial.guideAudios, phase, trialIndex]);

  useEffect(() => {
    if (phase !== 'feedback' || !feedback) {
      return undefined;
    }

    audioSubscriptionRef.current?.remove();
    audioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(audioPlayerRef.current);
    audioPlayerRef.current = null;

    const { cleanup, player } = playAudioSourceWithCompletion(
      feedback.isCorrect ? PRACTICE_CORRECT_FEEDBACK_AUDIO : PRACTICE_WRONG_FEEDBACK_AUDIO,
      {
        downloadFirst: true,
        onComplete: () => setIsFeedbackAudioComplete(true),
        updateInterval: 200,
        warnLabel: 'digit span practice feedback audio',
      },
    );

    audioPlayerRef.current = player;

    return () => {
      if (audioPlayerRef.current === player) {
        audioPlayerRef.current = null;
      }
      cleanup();
    };
  }, [feedback, phase]);

  if (!arePracticeAssetsReady && phase !== 'complete') {
    return (
      <View style={styles.practiceAssetLoadingScreen}>
        <MountedPracticeAssetImages onAssetLoaded={handleMountedAssetLoaded} />
        <AssetLoadingOverlay />
      </View>
    );
  }

  return (
    <GameLayout
      activeGameId="digit-span"
      areaId="memory"
      guideTextOverride={phase === 'listen' ? KOREAN_TEXT.listenStatus : currentTrial.guide}
      immersivePlayArea
      isAttentionMonitoringActive={false}
      isAreaComplete={false}
      isStageBackgroundReady={phase === 'complete' || arePracticeAssetsReady}
      onPracticeExit={phase === 'complete' ? undefined : returnToGame}
      practiceExitLabel={KOREAN_TEXT.returnToGame}
      questionTimer={undefined}
      remainingQuestionCount={remainingCount}
      showTimer={false}
      softenChrome
      stageBackground={
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          priority="high"
          source={digitSpanBackgroundImage}
          style={styles.backgroundImage}
          transition={0}
        />
      }
      stageOverlay={
        phase === 'complete' ? (
          <PracticeCompletionOverlay
            backgroundSource={digitSpanBackgroundImage}
            onRetry={restartPractice}
            onReturnToGame={returnToGame}
            retryLabel={KOREAN_TEXT.retry}
            returnToGameLabel={KOREAN_TEXT.returnToGame}
            title={KOREAN_TEXT.completeTitle}
          />
        ) : undefined
      }
      totalTimer={undefined}
    >
      {arePracticeAssetsReady && phase !== 'complete' ? (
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
                    key={`${currentTrial.mode}-slot-${index}`}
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
                  <View key={row.join('-')} style={[styles.keypadRow, responsiveStyles.keypadRow]}>
                    {row.map((digit) => (
                      <Pressable
                        accessibilityLabel={`digit ${digit}`}
                        accessibilityRole="button"
                        disabled={inputLocked}
                        key={digit}
                        onPress={() => handleDigitPress(digit)}
                        style={({ pressed }) => [
                          styles.digitButton,
                          responsiveStyles.digitButton,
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
                    ))}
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
                      {KOREAN_TEXT.delete}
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
                      {KOREAN_TEXT.check}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>

          {phase === 'feedback' && feedback ? (
            <View style={styles.feedbackOverlay}>
              <View
                style={[
                  styles.feedbackPanel,
                  feedback.isCorrect ? styles.feedbackPanelCorrect : styles.feedbackPanelWrong,
                ]}
              >
                <Text
                  style={[
                    styles.feedbackTitle,
                    feedback.isCorrect ? styles.feedbackTitleCorrect : styles.feedbackTitleWrong,
                  ]}
                >
                  {feedback.title}
                </Text>
                <Text style={styles.feedbackMessage}>{feedback.message}</Text>
                <Pressable
                  disabled={!isFeedbackAudioComplete}
                  onPress={feedback.isCorrect ? moveToNextTrial : retryTrial}
                  style={({ pressed }) => [
                    styles.startButton,
                    !isFeedbackAudioComplete && styles.startButtonDisabled,
                    pressed && isFeedbackAudioComplete && styles.buttonPressed,
                  ]}
                >
                  <Text style={styles.startButtonText}>
                    {feedback.isCorrect
                      ? isLastTrial
                        ? KOREAN_TEXT.completeTitle
                        : KOREAN_TEXT.goToNext
                      : KOREAN_TEXT.retry}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      {phase === 'complete' && feedback ? (
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>기억력</Text>
          <Text style={styles.title}>{KOREAN_TEXT.completeTitle}</Text>
          <Text style={styles.description}>{KOREAN_TEXT.completeBody}</Text>
          <View style={styles.actionRow}>
            <Pressable
              onPress={restartPractice}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.secondaryButtonText}>{KOREAN_TEXT.retry}</Text>
            </Pressable>
            <Pressable
              onPress={returnToGame}
              style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.startButtonText}>{KOREAN_TEXT.returnToGame}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </GameLayout>
  );
}

function areSameDigits(left: readonly number[], right: readonly number[]) {
  return left.length === right.length && left.every((digit, index) => digit === right[index]);
}

function MountedPracticeAssetImages({
  onAssetLoaded,
}: {
  onAssetLoaded: (assetKey: string) => void;
}) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={styles.hiddenAssetLayer}
    >
      {DIGIT_SPAN_PRACTICE_IMAGE_ASSETS.map((source, index) => {
        const assetKey = getPracticeAssetKey(index);

        return (
          <Image
            cachePolicy="memory-disk"
            contentFit="contain"
            key={assetKey}
            onError={() => onAssetLoaded(assetKey)}
            onLoad={() => onAssetLoaded(assetKey)}
            priority="high"
            source={source}
            style={styles.hiddenAssetImage}
            transition={0}
          />
        );
      })}
    </View>
  );
}

function getPracticeAssetKey(index: number) {
  return `digit-span-practice-${index}`;
}

function createResponsiveStyles(size: { height: number; width: number }) {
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
  const digitGridWidth = digitButtonWidth * 3 + keypadGap * 2;
  const controlButtonHeight = scaleValue(66, scale);
  const controlButtonWidth = Math.floor((digitGridWidth - keypadGap) / 2);
  const controlRowTopMargin = scaleValue(22, scale);
  const digitGridHeight = digitButtonHeight * 3 + keypadGap * 2;
  const keypadGridHeight = digitGridHeight + keypadGap + controlRowTopMargin + controlButtonHeight;
  const keypadGridWidth = digitGridWidth;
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
    checkButtonText: {
      fontSize: scaleValue(24, scale),
    },
    checkButton: {
      borderRadius: scaleValue(12, scale),
      borderWidth: Math.max(2, scaleValue(2, scale)),
      height: scaleValue(66, scale),
      shadowRadius: scaleValue(7, scale),
      width: controlButtonWidth,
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
    keypad: {
      gap: keypadGap,
      width: digitGridWidth,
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
      width: digitGridWidth,
    },
  };
}

function scaleValue(value: number, scale: number) {
  return Math.round(value * scale);
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}
