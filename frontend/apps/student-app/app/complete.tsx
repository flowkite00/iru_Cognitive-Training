import { useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import forestImage from '@/assets/images/forest.png';
import starElephantImage from '@/assets/images/star-elephant.png';
import { uploadAttentionSession } from '@/src/features/session-flow/model/attentionUploadClient';
import {
  clearSessionFlow,
  getAttentionUploadPayload,
} from '@/src/features/session-flow/model/store';

const COMPLETE_TEXT = {
  backToStart: '\uCC98\uC74C\uC73C\uB85C',
  description: '\uC624\uB298\uC758 \uB124 \uAC00\uC9C0 \uAC8C\uC784\uC744 \uBAA8\uB450 \uB9C8\uCCE4\uC5B4\uC694.',
  title: '\uC815\uB9D0 \uBA4B\uC838\uC694!',
} as const;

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

const BURSTS = [
  { delay: 120, left: '24%', size: 74, top: '24%' },
  { delay: 780, left: '70%', size: 86, top: '22%' },
] as const;

function resetAnimation(animation: Animated.Value) {
  return Animated.timing(animation, {
    duration: 1,
    toValue: 0,
    useNativeDriver: true,
  });
}

export default function CompleteScreen() {
  const uploadStartedRef = useRef(false);
  const [attentionUploadStatus, setAttentionUploadStatus] = useState('attention local-ready');

  useEffect(() => {
    if (uploadStartedRef.current) {
      return;
    }

    uploadStartedRef.current = true;
    const payload = getAttentionUploadPayload();

    if (payload == null) {
      setAttentionUploadStatus('attention empty');
      return;
    }

    uploadAttentionSession(payload)
      .then((result) => {
        setAttentionUploadStatus(result.message);
        console.warn('student-app attention upload result', result);
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        setAttentionUploadStatus(`attention upload error: ${message}`);
        console.warn('student-app attention upload error', message);
      });
  }, []);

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
    clearSessionFlow();
    router.replace('/');
  };

  return (
    <View style={styles.screen}>
      <View style={styles.stage}>
        <View style={styles.copyGroup}>
          <Text style={styles.title}>{COMPLETE_TEXT.title}</Text>
          <Text style={styles.description}>{COMPLETE_TEXT.description}</Text>
        </View>

        <View style={styles.scene}>
          <Image contentFit="contain" source={forestImage} style={styles.forestImage} />
          <Image contentFit="contain" source={starElephantImage} style={styles.elephantImage} />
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
                      height: burst.size,
                      left: burst.left,
                      opacity: animation.interpolate({
                        inputRange: [0, 0.12, 0.82, 1],
                        outputRange: [0, 0.42, 0.14, 0],
                      }),
                      top: burst.top,
                      transform: [
                        {
                          scale: animation.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.55, 1.45],
                          }),
                        },
                      ],
                      width: burst.size,
                    },
                  ]}
                />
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
        <Text style={styles.uploadStatus}>{attentionUploadStatus}</Text>

          <Pressable
            accessibilityLabel={COMPLETE_TEXT.backToStart}
            accessibilityRole="button"
            onPress={handleRestartPress}
            style={({ pressed }) => [styles.restartButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.restartButtonText}>{COMPLETE_TEXT.backToStart}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: 'center',
    backgroundColor: '#f4e9c9',
    flex: 1,
    justifyContent: 'center',
  },
  stage: {
    alignItems: 'center',
    aspectRatio: 16 / 9,
    backgroundColor: '#fffaf0',
    borderColor: '#2b2b2b',
    borderRadius: 36,
    borderWidth: 3,
    justifyContent: 'center',
    maxHeight: '100%',
    maxWidth: 1180,
    overflow: 'hidden',
    paddingHorizontal: 56,
    position: 'relative',
    width: '100%',
  },
  copyGroup: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    top: 56,
    zIndex: 3,
  },
  scene: {
    alignItems: 'center',
    bottom: -90,
    height: 716,
    justifyContent: 'flex-end',
    maxWidth: 1560,
    position: 'absolute',
    width: '134%',
    zIndex: 1,
  },
  forestImage: {
    bottom: 0,
    height: 716,
    position: 'absolute',
    width: '100%',
  },
  elephantImage: {
    bottom: 228,
    height: 365,
    position: 'absolute',
    width: 410,
  },
  actionGroup: {
    alignItems: 'center',
    bottom: 52,
    position: 'absolute',
    zIndex: 3,
  },
  celebrationLayer: {
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 2,
  },
  burst: {
    borderColor: '#f1c453',
    borderRadius: 999,
    borderWidth: 4,
    position: 'absolute',
  },
  sparkle: {
    backgroundColor: '#f6bf4f',
    borderRadius: 3,
    position: 'absolute',
  },
  confetti: {
    borderRadius: 3,
    height: 14,
    position: 'absolute',
    width: 10,
  },
  title: {
    color: '#242424',
    fontSize: 54,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 64,
    marginBottom: 8,
    textAlign: 'center',
  },
  description: {
    color: '#4d4d4d',
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 38,
    textAlign: 'center',
  },
  uploadStatus: {
    color: '#6b7280',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 16,
    marginBottom: 12,
    textAlign: 'center',
  },
  restartButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 18,
    height: 68,
    justifyContent: 'center',
    minWidth: 210,
    paddingHorizontal: 34,
  },
  restartButtonText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 30,
    textAlign: 'center',
  },
  buttonPressed: {
    opacity: 0.84,
    transform: [{ scale: 0.98 }],
  },
});
