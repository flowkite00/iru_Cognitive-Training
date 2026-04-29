import { Image } from 'expo-image';
import { useEffect, useMemo } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import blueBalloonImage from '@/assets/images/games/attention/go_nogo_blue_balloon.png';
import redBalloonImage from '@/assets/images/games/attention/go_nogo_red_balloon.png';

import type { UseGoNoGoPlayResult } from '../model/useGoNoGoPlay';

const KOREAN_TEXT = {
  area: '\uC8FC\uC758\uB825',
  title: 'GO & NO GO',
  description:
    'GO\uAC00 \uB098\uC624\uBA74 \uBE68\uAC04 \uD48D\uC120\uC744 \uB204\uB974\uACE0, NO GO\uAC00 \uB098\uC624\uBA74 \uD30C\uB780 \uD48D\uC120\uC744 \uBCF4\uACE0 \uAE30\uB2E4\uB824\uC694.',
  start: '\uC2DC\uC791\uD558\uAE30',
  fixationGuide: '\uAC00\uC6B4\uB370\uB97C \uC798 \uBCF4\uACE0 \uC900\uBE44\uD574\uC694.',
  doneTitle: '\uB05D\uB0AC\uC5B4\uC694!',
  doneDescription: 'GO / NO GO \uB180\uC774\uB97C \uBAA8\uB450 \uB9C8\uCCE4\uC5B4\uC694.',
  restart: '\uB2E4\uC2DC\uD558\uAE30',
} as const;

export function GoNoGoPlay({
  currentTrial,
  phase,
  startGame,
  handleStimulusPress,
}: UseGoNoGoPlayResult) {
  const isGoTrial = currentTrial?.stimulusType === 'GO';
  const balloonImage = isGoTrial ? redBalloonImage : blueBalloonImage;
  const feedbackProgress = useMemo(() => new Animated.Value(0), []);

  useEffect(() => {
    if (phase !== 'feedback') {
      feedbackProgress.setValue(0);
      return;
    }

    Animated.timing(feedbackProgress, {
      duration: 240,
      easing: Easing.out(Easing.cubic),
      toValue: 1,
      useNativeDriver: true,
    }).start();
  }, [feedbackProgress, phase]);

  const balloonScale = feedbackProgress.interpolate({
    inputRange: [0, 0.32, 1],
    outputRange: [1, 0.96, 1],
  });
  const balloonOpacity = feedbackProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.92],
  });

  return (
    <View style={styles.container}>
      {phase === 'intro' ? (
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
          <Text style={styles.title}>{KOREAN_TEXT.title}</Text>
          <Text style={styles.description}>{KOREAN_TEXT.description}</Text>

          <View style={styles.balloonPreviewRow}>
            <Image contentFit="contain" source={redBalloonImage} style={styles.previewImage} />
            <Image contentFit="contain" source={blueBalloonImage} style={styles.previewImage} />
          </View>

          <Pressable onPress={startGame} style={({ pressed }) => [styles.startButton, pressed && styles.pressed]}>
            <Text style={styles.startButtonText}>{KOREAN_TEXT.start}</Text>
          </Pressable>
        </View>
      ) : null}

      {phase === 'fixation' ? (
        <View style={styles.centerContent}>
          <Text style={styles.fixation}>+</Text>
          <Text style={styles.helperText}>{KOREAN_TEXT.fixationGuide}</Text>
        </View>
      ) : null}

      {phase === 'stimulus' && currentTrial ? (
        <View style={styles.centerContent}>
          <Pressable
            onPress={handleStimulusPress}
            style={({ pressed }) => [styles.stimulusButton, pressed && styles.pressed]}
          >
            <Image contentFit="contain" source={balloonImage} style={styles.stimulusImage} />
          </Pressable>
        </View>
      ) : null}

      {phase === 'feedback' && currentTrial ? (
        <View style={styles.centerContent}>
          <View style={styles.feedbackStage}>
            <Animated.View
              style={{
                opacity: balloonOpacity,
                transform: [{ scale: balloonScale }],
              }}
            >
              <Image contentFit="contain" source={balloonImage} style={styles.stimulusImage} />
            </Animated.View>
          </View>
        </View>
      ) : null}

      {phase === 'done' ? (
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
          <Text style={styles.title}>{KOREAN_TEXT.doneTitle}</Text>
          <Text style={styles.description}>{KOREAN_TEXT.doneDescription}</Text>

          <Pressable onPress={startGame} style={({ pressed }) => [styles.startButton, pressed && styles.pressed]}>
            <Text style={styles.startButtonText}>{KOREAN_TEXT.restart}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  centerContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  areaText: {
    color: '#6b9d3e',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 10,
  },
  title: {
    color: '#242424',
    fontSize: 34,
    fontWeight: '900',
    marginBottom: 14,
    textAlign: 'center',
  },
  description: {
    color: '#4d4d4d',
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 28,
    marginBottom: 28,
    maxWidth: 560,
    textAlign: 'center',
  },
  balloonPreviewRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 44,
    marginBottom: 28,
  },
  previewImage: {
    height: 142,
    width: 100,
  },
  startButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 16,
    minWidth: 180,
    paddingHorizontal: 28,
    paddingVertical: 16,
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  fixation: {
    color: '#242424',
    fontSize: 72,
    fontWeight: '900',
    lineHeight: 88,
    marginBottom: 12,
  },
  helperText: {
    color: '#646464',
    fontSize: 17,
    fontWeight: '600',
    marginTop: 18,
    maxWidth: 520,
    textAlign: 'center',
  },
  stimulusButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 340,
    minWidth: 256,
  },
  stimulusImage: {
    height: 318,
    width: 223,
  },
  feedbackStage: {
    alignItems: 'center',
    height: 374,
    justifyContent: 'center',
    width: 330,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
