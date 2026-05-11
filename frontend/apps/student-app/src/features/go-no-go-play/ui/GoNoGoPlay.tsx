import { Image } from 'expo-image';
import { useEffect, useMemo } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';

import blueBalloonImage from '@/assets/images/games/attention/go_nogo_blue_balloon.png';
import redBalloonImage from '@/assets/images/games/attention/go_nogo_red_balloon.png';

import { styles } from './GoNoGoPlay.styles';
import type { UseGoNoGoPlayResult } from '../model/useGoNoGoPlay';

type GoNoGoPlayProps = UseGoNoGoPlayResult & {
  startPractice?: () => void;
};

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
  startPractice,
  handleStimulusPress,
}: GoNoGoPlayProps) {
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
  const pulseScale = feedbackProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.72, 1.32],
  });
  const pulseOpacity = feedbackProgress.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0.35, 0.2, 0],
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

          <View style={styles.introButtonRow}>
            {startPractice ? (
              <Pressable
                onPress={startPractice}
                style={({ pressed }) => [styles.practiceButton, pressed && styles.pressed]}
              >
                <Text style={styles.practiceButtonText}>연습문제</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={startGame} style={({ pressed }) => [styles.startButton, pressed && styles.pressed]}>
              <Text style={styles.startButtonText}>{KOREAN_TEXT.start}</Text>
            </Pressable>
          </View>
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
              style={[
                styles.feedbackPulse,
                {
                  opacity: pulseOpacity,
                  transform: [{ scale: pulseScale }],
                },
              ]}
            />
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

