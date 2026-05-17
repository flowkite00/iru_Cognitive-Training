import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, Text, View } from 'react-native';

import leftArrowImage from '@/assets/images/left_arrow.png';
import nightImage from '@/assets/images/night.png';
import rightArrowImage from '@/assets/images/right_arrow.png';
import starElephantImage from '@/assets/images/star-elephant.png';
import endAudio from '@/assets/sounds/end.mp3';
import { useImageLoadGate } from '@/src/shared/assets';
import { playAudioSourceWithCompletion } from '@/src/shared/audio';
import {
  AssetLoadingOverlay,
  ONBOARDING_STAGE_HEIGHT,
  ONBOARDING_STAGE_WIDTH,
  ResponsiveStage,
} from '@/src/shared/ui';

import { styles } from './CompleteScreen.styles';
import { flushPendingAttentionUploads } from '../model/attentionUploadQueue';
import {
  clearLearningSessionSelection,
  clearSessionFlow,
  enqueueStoredAttentionUploadPayload,
  useSessionFlowStore,
} from '../model/store';

const COMPLETE_TEXT = {
  backToStart: '처음으로',
  description: '오늘의 네 가지 게임을 모두 마쳤어요.',
  retryAttentionUpload: '다시 저장',
  sessionSelect: '스탬프판으로',
  title: '정말 멋져요!',
  uploadFailed: '주의력 결과 저장에 실패했어요.',
  uploadRetryGuide: '네트워크를 확인한 뒤 다시 저장해 주세요.',
  uploadSaving: '결과를 저장하고 있어요.',
} as const;
const COMPLETE_IMAGE_IDS = ['background', 'elephant', 'left-arrow', 'right-arrow'] as const;

const CONFETTI_COLORS = ['#f6bf4f', '#f29f8f', '#83b8d9', '#86c77a', '#d98abb'] as const;

const CONFETTI_PIECES = [
  { color: CONFETTI_COLORS[0], delay: 80, duration: 4600, left: '14%', rotate: '-16deg', top: '20%' },
  { color: CONFETTI_COLORS[2], delay: 480, duration: 5200, left: '22%', rotate: '14deg', top: '15%' },
  { color: CONFETTI_COLORS[4], delay: 860, duration: 5000, left: '33%', rotate: '28deg', top: '25%' },
  { color: CONFETTI_COLORS[1], delay: 180, duration: 5400, left: '66%', rotate: '-24deg', top: '18%' },
  { color: CONFETTI_COLORS[0], delay: 620, duration: 4800, left: '73%', rotate: '18deg', top: '26%' },
  { color: CONFETTI_COLORS[3], delay: 1040, duration: 5600, left: '83%', rotate: '-12deg', top: '17%' },
] as const;

const SPARKLES = [
  { delay: 0, left: '28%', size: 16, top: '35%' },
  { delay: 420, left: '46%', size: 12, top: '28%' },
  { delay: 760, left: '64%', size: 14, top: '33%' },
  { delay: 1120, left: '77%', size: 10, top: '42%' },
] as const;

const FIREWORK_RAYS = Array.from({ length: 12 }, (_, index) => index);

const BURSTS = [
  { color: '#ffd36a', delay: 120, left: '18%', size: 128, top: '14%' },
  { color: '#ff8f9b', delay: 520, left: '36%', size: 104, top: '22%' },
  { color: '#83d7ff', delay: 780, left: '68%', size: 138, top: '13%' },
  { color: '#b8f08a', delay: 1180, left: '82%', size: 96, top: '27%' },
] as const;

function resetAnimation(animation: Animated.Value) {
  return Animated.timing(animation, {
    duration: 1,
    toValue: 0,
    useNativeDriver: true,
  });
}

export function CompleteScreen() {
  const uploadStartedRef = useRef(false);
  const [attentionUploadState, setAttentionUploadState] = useState<'failed' | 'idle' | 'uploading'>('idle');
  const { areImagesReady, markImageLoaded } = useImageLoadGate(COMPLETE_IMAGE_IDS);
  const hasAttentionUploadsToRetry = useSessionFlowStore(state =>
    state.attentionUploadPayload != null || state.pendingAttentionUploads.length > 0,
  );
  const [shouldAnimate, setShouldAnimate] = useState(false);
  const confettiAnimations = useMemo(
    () => CONFETTI_PIECES.map(() => new Animated.Value(0)),
    [],
  );
  const sparkleAnimations = useMemo(
    () => SPARKLES.map(() => new Animated.Value(0)),
    [],
  );
  const burstAnimations = useMemo(
    () => BURSTS.map(() => new Animated.Value(0)),
    [],
  );
  const loopsRef = useRef<Animated.CompositeAnimation[]>([]);

  const submitAttentionUpload = useCallback(async () => {
    if (!hasAttentionUploadsToRetry) {
      setAttentionUploadState('idle');
      return;
    }

    setAttentionUploadState('uploading');

    try {
      enqueueStoredAttentionUploadPayload(null);
      const queueResult = await flushPendingAttentionUploads({ force: true });
      setAttentionUploadState(queueResult.failed > 0 ? 'failed' : 'idle');
    } catch {
      setAttentionUploadState('failed');
    }
  }, [hasAttentionUploadsToRetry]);

  useEffect(() => {
    const { cleanup } = playAudioSourceWithCompletion(endAudio, {
      onComplete: () => undefined,
      warnLabel: 'completion voice',
    });

    return cleanup;
  }, []);

  useEffect(() => {
    if (!hasAttentionUploadsToRetry || uploadStartedRef.current) {
      return;
    }

    uploadStartedRef.current = true;
    void submitAttentionUpload();
  }, [hasAttentionUploadsToRetry, submitAttentionUpload]);

  useEffect(() => {
    let isMounted = true;

    AccessibilityInfo.isReduceMotionEnabled().then((isReduceMotionEnabled) => {
      if (isMounted) {
        setShouldAnimate(!isReduceMotionEnabled);
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!shouldAnimate) {
      return undefined;
    }

    const loops = [
      ...confettiAnimations.map((animation, index) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(CONFETTI_PIECES[index].delay),
            Animated.timing(animation, {
              duration: CONFETTI_PIECES[index].duration,
              easing: Easing.inOut(Easing.sin),
              toValue: 1,
              useNativeDriver: true,
            }),
            resetAnimation(animation),
          ]),
          { resetBeforeIteration: false },
        ),
      ),
      ...sparkleAnimations.map((animation, index) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(SPARKLES[index].delay),
            Animated.timing(animation, {
              duration: 2200,
              easing: Easing.inOut(Easing.sin),
              toValue: 1,
              useNativeDriver: true,
            }),
            resetAnimation(animation),
          ]),
          { resetBeforeIteration: false },
        ),
      ),
      ...burstAnimations.map((animation, index) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(BURSTS[index].delay),
            Animated.timing(animation, {
              duration: 3000,
              easing: Easing.out(Easing.cubic),
              toValue: 1,
              useNativeDriver: true,
            }),
            resetAnimation(animation),
          ]),
          { resetBeforeIteration: false },
        ),
      ),
    ];

    loopsRef.current = loops;
    loops.forEach((loop) => loop.start());

    return () => {
      loops.forEach((loop) => loop.stop());
      loopsRef.current = [];
      confettiAnimations.forEach((animation) => animation.setValue(0));
      sparkleAnimations.forEach((animation) => animation.setValue(0));
      burstAnimations.forEach((animation) => animation.setValue(0));
    };
  }, [burstAnimations, confettiAnimations, shouldAnimate, sparkleAnimations]);

  const handleRestartPress = () => {
    enqueueStoredAttentionUploadPayload(null);
    clearSessionFlow();
    router.replace('/age');
  };

  const handleSessionSelectPress = () => {
    enqueueStoredAttentionUploadPayload(null);
    clearLearningSessionSelection();
    router.replace('/reward');
  };

  return (
    <View style={styles.screen}>
      <Image
        contentFit="cover"
        onError={() => markImageLoaded('background')}
        onLoad={() => markImageLoaded('background')}
        pointerEvents="none"
        source={nightImage}
        style={styles.screenBackgroundImage}
      />
      <ResponsiveStage
        height={ONBOARDING_STAGE_HEIGHT}
        stageStyle={[styles.stage, !areImagesReady && styles.stageHidden]}
        width={ONBOARDING_STAGE_WIDTH}
      >
        <View style={styles.copyGroup}>
          <Text style={styles.title}>{COMPLETE_TEXT.title}</Text>
          <Text style={styles.description}>{COMPLETE_TEXT.description}</Text>
        </View>

        <View style={styles.scene}>
          <Image
            contentFit="contain"
            onError={() => markImageLoaded('elephant')}
            onLoad={() => markImageLoaded('elephant')}
            source={starElephantImage}
            style={styles.elephantImage}
          />
        </View>

        {shouldAnimate ? (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            pointerEvents="none"
            style={styles.celebrationLayer}
          >
            {BURSTS.map((burst, index) => {
              const animation = burstAnimations[index];

              return (
                <Animated.View
                  key={`burst-${burst.left}`}
                  style={[
                    styles.burst,
                    {
                      borderColor: burst.color,
                      height: burst.size,
                      left: burst.left,
                      opacity: animation.interpolate({
                        inputRange: [0, 0.12, 0.72, 1],
                        outputRange: [0, 0.86, 0.28, 0],
                      }),
                      top: burst.top,
                      transform: [
                        {
                          scale: animation.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.18, 1.38],
                          }),
                        },
                      ],
                      width: burst.size,
                    },
                  ]}
                >
                  <Animated.View
                    style={[
                      styles.fireworkCore,
                      {
                        backgroundColor: burst.color,
                        opacity: animation.interpolate({
                          inputRange: [0, 0.16, 0.56, 1],
                          outputRange: [0, 0.95, 0.34, 0],
                        }),
                      },
                    ]}
                  />
                  {FIREWORK_RAYS.map((rayIndex) => (
                    <Animated.View
                      key={`burst-${burst.left}-ray-${rayIndex}`}
                      style={[
                        styles.fireworkRay,
                        {
                          backgroundColor: burst.color,
                          opacity: animation.interpolate({
                            inputRange: [0, 0.14, 0.7, 1],
                            outputRange: [0, 0.9, 0.2, 0],
                          }),
                          transform: [
                            { rotate: `${rayIndex * 30}deg` },
                            {
                              translateY: animation.interpolate({
                                inputRange: [0, 1],
                                outputRange: [-10, -(burst.size / 2 + 10)],
                              }),
                            },
                          ],
                        },
                      ]}
                    />
                  ))}
                </Animated.View>
              );
            })}

            {SPARKLES.map((sparkle, index) => {
              const animation = sparkleAnimations[index];

              return (
                <Animated.View
                  key={`sparkle-${sparkle.left}`}
                  style={[
                    styles.sparkle,
                    {
                      height: sparkle.size,
                      left: sparkle.left,
                      opacity: animation.interpolate({
                        inputRange: [0, 0.35, 0.72, 1],
                        outputRange: [0.08, 0.88, 0.42, 0.08],
                      }),
                      top: sparkle.top,
                      transform: [
                        {
                          scale: animation.interpolate({
                            inputRange: [0, 0.5, 1],
                            outputRange: [0.78, 1.2, 0.78],
                          }),
                        },
                        {
                          rotate: animation.interpolate({
                            inputRange: [0, 1],
                            outputRange: ['0deg', '90deg'],
                          }),
                        },
                      ],
                      width: sparkle.size,
                    },
                  ]}
                />
              );
            })}

            {CONFETTI_PIECES.map((piece, index) => {
              const animation = confettiAnimations[index];

              return (
                <Animated.View
                  key={`confetti-${piece.left}`}
                  style={[
                    styles.confetti,
                    {
                      backgroundColor: piece.color,
                      left: piece.left,
                      opacity: animation.interpolate({
                        inputRange: [0, 0.16, 0.76, 1],
                        outputRange: [0, 0.78, 0.78, 0],
                      }),
                      top: piece.top,
                      transform: [
                        {
                          translateY: animation.interpolate({
                            inputRange: [0, 1],
                            outputRange: [-12, 150],
                          }),
                        },
                        {
                          translateX: animation.interpolate({
                            inputRange: [0, 0.5, 1],
                            outputRange: [0, index % 2 === 0 ? 16 : -14, index % 2 === 0 ? -8 : 10],
                          }),
                        },
                        {
                          rotate: animation.interpolate({
                            inputRange: [0, 1],
                            outputRange: [piece.rotate, index % 2 === 0 ? '72deg' : '-64deg'],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              );
            })}
          </View>
        ) : null}

        <View style={styles.actionGroup}>
          {attentionUploadState !== 'idle' ? (
            <View style={styles.uploadNotice}>
              {attentionUploadState === 'uploading' ? (
                <Text style={styles.uploadNoticeText}>{COMPLETE_TEXT.uploadSaving}</Text>
              ) : (
                <>
                  <Text style={[styles.uploadNoticeText, styles.uploadNoticeTextError]}>
                    {COMPLETE_TEXT.uploadFailed}
                  </Text>
                  <Text style={styles.uploadNoticeText}>{COMPLETE_TEXT.uploadRetryGuide}</Text>
                  <Pressable
                    accessibilityLabel={COMPLETE_TEXT.retryAttentionUpload}
                    accessibilityRole="button"
                    onPress={submitAttentionUpload}
                    style={({ pressed }) => [styles.retryButton, pressed && styles.buttonPressed]}
                  >
                    <Text style={styles.retryButtonText}>{COMPLETE_TEXT.retryAttentionUpload}</Text>
                  </Pressable>
                </>
              )}
            </View>
          ) : null}

          <View style={styles.actionButtonRow}>
            <Pressable
              accessibilityLabel={COMPLETE_TEXT.backToStart}
              accessibilityRole="button"
              onPress={handleRestartPress}
              style={({ pressed }) => [styles.arrowButton, pressed && styles.buttonPressed]}
            >
              <Image
                contentFit="contain"
                onError={() => markImageLoaded('left-arrow')}
                onLoad={() => markImageLoaded('left-arrow')}
                source={leftArrowImage}
                style={styles.arrowButtonImage}
              />
              <Text style={styles.arrowButtonLabel}>{COMPLETE_TEXT.backToStart}</Text>
            </Pressable>
            <Pressable
              accessibilityLabel={COMPLETE_TEXT.sessionSelect}
              accessibilityRole="button"
              onPress={handleSessionSelectPress}
              style={({ pressed }) => [styles.arrowButton, pressed && styles.buttonPressed]}
            >
              <Image
                contentFit="contain"
                onError={() => markImageLoaded('right-arrow')}
                onLoad={() => markImageLoaded('right-arrow')}
                source={rightArrowImage}
                style={styles.arrowButtonImage}
              />
              <Text style={styles.arrowButtonLabel}>스탬프</Text>
            </Pressable>
          </View>
        </View>
      </ResponsiveStage>
      {!areImagesReady ? <AssetLoadingOverlay /> : null}
    </View>
  );
}
