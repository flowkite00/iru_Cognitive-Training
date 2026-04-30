import { Image } from 'expo-image';
import { useEffect, useMemo } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import blueBalloonImage from '@/assets/images/games/attention/go_nogo_blue_balloon.png';
import redBalloonImage from '@/assets/images/games/attention/go_nogo_red_balloon.png';

import type { UseGoNoGoPlayResult } from '../model/useGoNoGoPlay';

const KOREAN_TEXT = {
  area: '주의력',
  title: 'GO & NO GO - 풍선 터뜨리기',
  description:
    '빨간 풍선은 빠르게 톡! 파란 풍선은 손을 멈추고 기다려요.',
  redBalloonName: '빨간 풍선',
  redBalloonDescription: '보이면 톡! 눌러요.',
  blueBalloonName: '파란 풍선',
  blueBalloonDescription: '보이면 멈춤! 기다려요.',
  start: '시작하기',
  fixationGuide: '가운데를 잘 보고 준비해요.',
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
            <View style={styles.balloonGuide}>
              <Image contentFit="contain" source={redBalloonImage} style={styles.previewImage} />
              <Text style={[styles.balloonName, styles.redBalloonName]}>{KOREAN_TEXT.redBalloonName}</Text>
              <Text style={styles.balloonDescription}>{KOREAN_TEXT.redBalloonDescription}</Text>
            </View>
            <View style={styles.balloonGuide}>
              <Image contentFit="contain" source={blueBalloonImage} style={styles.previewImage} />
              <Text style={[styles.balloonName, styles.blueBalloonName]}>{KOREAN_TEXT.blueBalloonName}</Text>
              <Text style={styles.balloonDescription}>{KOREAN_TEXT.blueBalloonDescription}</Text>
            </View>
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
    fontSize: 32,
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
    alignItems: 'stretch',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 18,
    justifyContent: 'center',
    marginBottom: 22,
    maxWidth: 620,
  },
  balloonGuide: {
    alignItems: 'center',
    borderColor: '#242424',
    borderRadius: 22,
    borderWidth: 2,
    height: 218,
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 16,
    width: 210,
  },
  previewImage: {
    height: 118,
    width: 88,
  },
  balloonName: {
    fontSize: 18,
    fontWeight: '900',
    marginTop: 8,
    textAlign: 'center',
  },
  redBalloonName: {
    color: '#e64b45',
  },
  blueBalloonName: {
    color: '#3c78ad',
  },
  balloonDescription: {
    color: '#555555',
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 22,
    marginTop: 6,
    textAlign: 'center',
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
    minHeight: 420,
    minWidth: 300,
  },
  stimulusImage: {
    height: 390,
    width: 274,
  },
  feedbackStage: {
    alignItems: 'center',
    height: 440,
    justifyContent: 'center',
    width: 340,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
