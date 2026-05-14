import { Image } from 'expo-image';
import { useEffect, useMemo } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';

import magicHatBackImage from '@/assets/images/go-nogo/magic_hat_back.png';
import magicHatFrontImage from '@/assets/images/go-nogo/magic_hat_front.png';
import rabbitImage from '@/assets/images/go-nogo/rabbit_idle.png';
import skyImage from '@/assets/images/go-nogo/sky.png';
import wolfImage from '@/assets/images/go-nogo/wolf_idle.png';
import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import leftArrowImage from '@/assets/images/left_arrow.png';
import rightArrowImage from '@/assets/images/right_arrow.png';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';

import { styles } from './GoNoGoPlay.styles';
import type { UseGoNoGoPlayResult } from '../model/useGoNoGoPlay';

type GoNoGoPlayProps = UseGoNoGoPlayResult & {
  startPractice?: () => void;
};

const KOREAN_TEXT = {
  area: '', // 고노고 스타일 인트로에서는 영역 라벨을 노출하지 않습니다.
  title: '마법 모자 친구들',
  description:
    '', // 규칙 설명은 아래 카드 안에서 보여주기 때문에 상단 설명은 비워둡니다.
  wolfName: '늑대',
  wolfDescription: '보이면 톡! 눌러요.',
  rabbitName: '토끼',
  rabbitDescription: '보이면 멈춤! 기다려요.',
  start: '시작하기',
} as const;

const ANIMAL_BY_STIMULUS = {
  GO: {
    accessibilityLabel: '늑대',
    source: wolfImage,
  },
  NOGO: {
    accessibilityLabel: '토끼',
    source: rabbitImage,
  },
} as const;

export function GoNoGoPlay({
  currentTrial,
  isPaused,
  phase,
  resumeGame,
  startGame,
  startPractice,
  handleStimulusPress,
}: GoNoGoPlayProps) {
  const currentAnimal = currentTrial ? ANIMAL_BY_STIMULUS[currentTrial.stimulusType] : null;
  const animalProgress = useMemo(() => new Animated.Value(0), []);

  useEffect(() => {
    if (isPaused) {
      animalProgress.stopAnimation();
      return;
    }

    if (phase === 'stimulus') {
      Animated.timing(animalProgress, {
        duration: 320,
        easing: Easing.out(Easing.cubic),
        toValue: 1,
        useNativeDriver: true,
      }).start();
      return;
    }

    if (phase === 'feedback') {
      Animated.timing(animalProgress, {
        duration: 320,
        easing: Easing.in(Easing.cubic),
        toValue: 0,
        useNativeDriver: true,
      }).start();
      return;
    }

    animalProgress.setValue(0);
  }, [animalProgress, currentTrial, isPaused, phase]);

  const animalTranslateY = animalProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [190, 0],
  });
  const animalScale = animalProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1],
  });
  const animalOpacity = animalProgress.interpolate({
    inputRange: [0, 0.2, 1],
    outputRange: [0, 1, 1],
  });
  const showGameStage = phase !== 'intro' && phase !== 'done';

  return (
    <View style={styles.container}>
      {phase === 'intro' ? (
        <View style={styles.centerContent}>
          <HiddenMountedImages
            sources={[
              skyImage,
              magicHatBackImage,
              magicHatFrontImage,
              rabbitImage,
              wolfImage,
            ]}
          />
          <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
          <Text style={styles.title}>{KOREAN_TEXT.title}</Text>
          <Text style={styles.description}>{KOREAN_TEXT.description}</Text>

          <View style={styles.balloonPreviewRow}>
            <View style={styles.balloonGuide}>
              <Image
                contentFit="cover"
                pointerEvents="none"
                source={introIvoryPaperTextureImage}
                style={styles.balloonGuideBackground}
              />
              <View style={[styles.ruleBadge, styles.goBadge]}>
                <Text style={styles.goBadgeText}>O</Text>
              </View>
              <Image contentFit="contain" source={wolfImage} style={styles.previewImage} />
              <Text style={[styles.balloonName, styles.wolfName]}>{KOREAN_TEXT.wolfName}</Text>
              <Text style={styles.balloonDescription}>{KOREAN_TEXT.wolfDescription}</Text>
            </View>
            <View style={styles.balloonGuide}>
              <Image
                contentFit="cover"
                pointerEvents="none"
                source={introIvoryPaperTextureImage}
                style={styles.balloonGuideBackground}
              />
              <View style={[styles.ruleBadge, styles.noGoBadge]}>
                <Text style={styles.noGoBadgeText}>X</Text>
              </View>
              <Image contentFit="contain" source={rabbitImage} style={styles.previewImage} />
              <Text style={[styles.balloonName, styles.rabbitName]}>{KOREAN_TEXT.rabbitName}</Text>
              <Text style={styles.balloonDescription}>{KOREAN_TEXT.rabbitDescription}</Text>
            </View>
          </View>

          <View style={styles.introButtonRow}>
            {startPractice ? (
              <Pressable
                onPress={startPractice}
                style={({ pressed }) => [styles.arrowButton, pressed && styles.pressed]}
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
            <Pressable onPress={startGame} style={({ pressed }) => [styles.arrowButton, pressed && styles.pressed]}>
              <Image
                contentFit="contain"
                pointerEvents="none"
                source={rightArrowImage}
                style={styles.arrowButtonImage}
              />
              <Text style={styles.arrowButtonLabel}>{KOREAN_TEXT.start}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {showGameStage ? (
        <View style={styles.gameStageWrap}>
          <Pressable
            accessibilityLabel={currentAnimal?.accessibilityLabel ?? '마법 모자'}
            accessibilityRole="button"
            disabled={isPaused || phase !== 'stimulus'}
            onPress={handleStimulusPress}
            style={({ pressed }) => [
              styles.sceneButton,
              pressed && !isPaused && phase === 'stimulus' && styles.pressed,
            ]}
          >
            <View pointerEvents="none" style={styles.scene}>
              <Image contentFit="contain" source={magicHatBackImage} style={styles.hatBack} />

              <View style={styles.animalWindow}>
                {currentAnimal ? (
                  <Animated.View
                    style={[
                      styles.animalMotion,
                      {
                        opacity: animalOpacity,
                        transform: [
                          { translateY: animalTranslateY },
                          { scale: animalScale },
                        ],
                      },
                    ]}
                  >
                    <Image
                      accessibilityLabel={currentAnimal.accessibilityLabel}
                      contentFit="contain"
                      source={currentAnimal.source}
                      style={styles.animalImage}
                    />
                  </Animated.View>
                ) : null}
              </View>

              <View style={styles.hatFrontClip}>
                <Image contentFit="contain" source={magicHatFrontImage} style={styles.hatFrontImage} />
              </View>
            </View>
          </Pressable>
        </View>
      ) : null}

      {isPaused ? (
        <View style={styles.pauseOverlay}>
          <View style={styles.pausePanel}>
            <Text style={styles.pauseTitle}>일시정지</Text>
            <Pressable
              accessibilityLabel="게임 계속 하기"
              accessibilityRole="button"
              onPress={resumeGame}
              style={({ pressed }) => [styles.resumeButton, pressed && styles.pressed]}
            >
              <Text style={styles.resumeButtonText}>게임 계속 하기</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

