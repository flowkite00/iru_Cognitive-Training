import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Easing,
  ImageBackground,
  ImageSourcePropType,
  ImageStyle,
  LayoutChangeEvent,
  Pressable,
  StyleProp,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import backgroundImage from '@/assets/images/background.png';
import focusSectionImage from '@/assets/images/mainpage/focus-section.png';
import languageSectionImage from '@/assets/images/mainpage/language-section.png';
import memorySectionImage from '@/assets/images/mainpage/memory-section.png';
import problemSolvingSectionImage from '@/assets/images/mainpage/problem-solving-section.png';
import sunImage from '@/assets/images/mainpage/sun.png';
import type { TrainingAreaId, TrainingAreaRoute } from '@/src/entities/training-game';
import {
  clearSessionFlow,
  getActiveTrainingAreaId,
  getAssignedTrainingGame,
  getTrainingFlowState,
} from '@/src/features/session-flow/model/store';

import { styles } from './MainPage.styles';
import { preloadMainPageAssets } from '../model/preloadMainPageAssets';

type MainArea = {
  id: TrainingAreaId;
  accessibilityLabel: string;
  image: ImageSourcePropType;
  label: string;
  route: TrainingAreaRoute;
  style: StyleProp<ViewStyle>;
  buildingStyle: StyleProp<ImageStyle>;
};

const SESSION_SELECT_ROUTE = '/session' as const;
const COMPLETE_ROUTE = '/complete' as const;
const MAIN_PAGE_TEXT = {
  attention: '\uC8FC\uC758\uB825',
  backToLogin: '\uCC98\uC74C\uC73C\uB85C(\uC0AD\uC81C\uC608\uC815)',
  gameStart: '\uAC8C\uC784 \uC2DC\uC791\uD558\uAE30',
  language: '\uC5B8\uC5B4',
  memory: '\uAE30\uC5B5\uB825',
  problemSolving: '\uBB38\uC81C\uD574\uACB0',
} as const;
const SUN_ENCOURAGEMENT_MESSAGES = [
  '\uC8FC\uC758\uB825 \uAC8C\uC784\uBD80\uD130 \uC2DC\uC791\uD574\uBCFC\uAE4C\uC694?',
  '\uC88B\uC544\uC694, \uC774\uBC88\uC5D4 \uAE30\uC5B5\uB825\uC744 \uBC18\uC9DD \uAE68\uC6CC\uBCFC\uAE4C\uC694?',
  '언어 놀이로 말의 힘을 꺼내봐요!',
  '\uC774\uC81C \uB9C8\uC9C0\uB9C9 \uBB38\uC81C\uD574\uACB0 \uAC8C\uC784\uC774\uC5D0\uC694! \uD654\uC774\uD305!',
] as const;

const LOCKED_AREA_MESSAGES: Record<TrainingAreaId, string> = {
  attention: '\uC8FC\uC758\uB825 \uB180\uC774\uB294 \uC9C0\uAE08 \uBC14\uB85C \uC2DC\uC791\uD560 \uC218 \uC788\uC5B4\uC694!',
  language: '\uC5B8\uC5B4 \uB180\uC774\uB294 \uC870\uAE08\uB9CC \uB354 \uB180\uBA74 \uC5F4\uB9B4 \uAC70\uC608\uC694.',
  memory: '\uAE30\uC5B5\uB825 \uB180\uC774\uB294 \uC870\uAE08\uB9CC \uB354 \uB180\uBA74 \uC5F4\uB9B4 \uAC70\uC608\uC694.',
  'problem-solving': '\uBB38\uC81C\uD574\uACB0 \uB180\uC774\uB294 \uC870\uAE08\uB9CC \uB354 \uB180\uBA74 \uC5F4\uB9B4 \uAC70\uC608\uC694.',
};

export function MainPage() {
  const [stageWidth, setStageWidth] = useState(0);
  const [, setFocusRevision] = useState(0);
  const [lockedAreaMessage, setLockedAreaMessage] = useState<string | null>(null);
  const sunFloat = useMemo(() => new Animated.Value(0), []);
  const guideEntrance = useMemo(() => new Animated.Value(0), []);
  const isCompactGuide = stageWidth > 0 && stageWidth < 640;

  useFocusEffect(
    useCallback(() => {
      setFocusRevision((revision) => revision + 1);
    }, []),
  );

  const flowState = getTrainingFlowState();
  const activeAreaId = getActiveTrainingAreaId();
  const encouragementMessage =
    SUN_ENCOURAGEMENT_MESSAGES[
      Math.min(flowState?.completedAreaIds.length ?? 0, SUN_ENCOURAGEMENT_MESSAGES.length - 1)
    ];

  const sunMessage = lockedAreaMessage ?? encouragementMessage;
  const guideTranslateY = useMemo(
    () =>
      Animated.add(
        guideEntrance.interpolate({
          inputRange: [0, 1],
          outputRange: [8, 0],
        }),
        sunFloat.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -5],
        }),
      ),
    [guideEntrance, sunFloat],
  );
  const sunRotate = useMemo(
    () =>
      sunFloat.interpolate({
        inputRange: [0, 1],
        outputRange: ['-1deg', '1deg'],
      }),
    [sunFloat],
  );

  useEffect(() => {
    void preloadMainPageAssets();
  }, []);

  useEffect(() => {
    Animated.timing(guideEntrance, {
      duration: 360,
      easing: Easing.out(Easing.cubic),
      toValue: 1,
      useNativeDriver: true,
    }).start();

    const floatAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(sunFloat, {
          duration: 1900,
          easing: Easing.inOut(Easing.sin),
          toValue: 1,
          useNativeDriver: true,
        }),
        Animated.timing(sunFloat, {
          duration: 1900,
          easing: Easing.inOut(Easing.sin),
          toValue: 0,
          useNativeDriver: true,
        }),
      ]),
    );

    floatAnimation.start();

    return () => {
      floatAnimation.stop();
    };
  }, [guideEntrance, sunFloat]);

  useEffect(() => {
    if (flowState?.completedAt) {
      router.replace(COMPLETE_ROUTE);
    }
  }, [flowState?.completedAt]);

  const handleAreaPress = (area: MainArea) => {
    if (!flowState) {
      router.push({ pathname: area.route });
      return;
    }

    if (activeAreaId !== area.id) {
      setLockedAreaMessage(LOCKED_AREA_MESSAGES[area.id]);
      return;
    }

    setLockedAreaMessage(null);
    const assignedGame = getAssignedTrainingGame(area.id);

    if (!assignedGame) {
      return;
    }

    router.push({ pathname: assignedGame.route });
  };

  const handleLoginDebugPress = () => {
    clearSessionFlow();
    router.replace(SESSION_SELECT_ROUTE);
  };

  const handleStageLayout = useCallback((event: LayoutChangeEvent) => {
    const nextStageWidth = Math.round(event.nativeEvent.layout.width);

    setStageWidth((currentStageWidth) =>
      Math.abs(currentStageWidth - nextStageWidth) > 1 ? nextStageWidth : currentStageWidth,
    );
  }, []);

  return (
    <View style={styles.screen}>
      <View onLayout={handleStageLayout} style={styles.stage}>
        <ImageBackground source={backgroundImage} resizeMode="stretch" style={styles.map}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.sunGuide,
              isCompactGuide && styles.sunGuideCompact,
              {
                opacity: guideEntrance,
                transform: [{ translateY: guideTranslateY }],
              },
            ]}
          >
            <Animated.View
              style={{
                transform: [{ rotate: sunRotate }],
              }}
            >
              <Image
                cachePolicy="memory-disk"
                contentFit="cover"
                priority="high"
                source={sunImage}
                style={[styles.sunMascot, isCompactGuide && styles.sunMascotCompact]}
                transition={0}
              />
            </Animated.View>
            <View style={[styles.sunSpeechBubble, isCompactGuide && styles.sunSpeechBubbleCompact]}>
              <View
                style={[
                  styles.sunSpeechTailBorder,
                  isCompactGuide && styles.sunSpeechTailBorderCompact,
                ]}
              />
              <View
                style={[
                  styles.sunSpeechTailFill,
                  isCompactGuide && styles.sunSpeechTailFillCompact,
                ]}
              />
              <View
                style={[
                  styles.sunSpeechSeamCover,
                  isCompactGuide && styles.sunSpeechSeamCoverCompact,
                ]}
              />
              <View
                style={[
                  styles.sunSpeechTailLowerDot,
                  isCompactGuide && styles.sunSpeechTailLowerDotCompact,
                ]}
              />
              <Text style={[styles.sunSpeechText, isCompactGuide && styles.sunSpeechTextCompact]}>
                {sunMessage}
              </Text>
            </View>
          </Animated.View>

          {MAIN_AREAS.map((area) => {
            const isEnabled = !flowState || activeAreaId === area.id;
            const isCompleted = Boolean(flowState?.completedAreaIds.includes(area.id));
            const isLocked = !isEnabled && !isCompleted;

            return (
              <Pressable
                accessibilityLabel={area.accessibilityLabel}
                accessibilityRole="button"
                accessibilityState={{ disabled: Boolean(flowState && isCompleted) }}
                disabled={Boolean(flowState && isCompleted)}
                key={area.id}
                onPress={() => handleAreaPress(area)}
                style={({ pressed }) => [
                  styles.area,
                  area.style,
                  flowState && activeAreaId === area.id && styles.areaActive,
                  pressed && styles.areaPressed,
                ]}
              >
                <Image
                  cachePolicy="memory-disk"
                  contentFit="contain"
                  priority="high"
                  source={area.image}
                  style={[
                    styles.building,
                    area.buildingStyle,
                    isLocked && styles.buildingLocked,
                  ]}
                  transition={0}
                />
                {(isCompleted || isLocked) && (
                  <View
                    style={[
                      styles.areaStatusBadge,
                      isCompleted ? styles.areaStatusBadgeCompleted : styles.areaStatusBadgeLocked,
                    ]}
                  >
                    <Feather
                      color={isCompleted ? '#2f8f4e' : '#d08a1f'}
                      name={isCompleted ? 'check-circle' : 'lock'}
                      size={isCompleted ? 34 : 32}
                    />
                  </View>
                )}
                <Text
                  style={[
                    styles.areaLabel,
                    isCompleted && styles.areaLabelCompleted,
                    isLocked && styles.areaLabelDisabled,
                  ]}
                >
                  {area.label}
                </Text>
                {flowState && isEnabled && (
                  <Text style={styles.areaStartLabel}>{MAIN_PAGE_TEXT.gameStart}</Text>
                )}
              </Pressable>
            );
          })}

          <Pressable
            accessibilityLabel={MAIN_PAGE_TEXT.backToLogin}
            accessibilityRole="button"
            onPress={handleLoginDebugPress}
            style={({ pressed }) => [
              styles.loginDebugButton,
              pressed && styles.loginDebugButtonPressed,
            ]}
          >
            <Text style={styles.loginDebugButtonText}>{MAIN_PAGE_TEXT.backToLogin}</Text>
          </Pressable>
        </ImageBackground>
      </View>
    </View>
  );
}

const MAIN_AREAS: MainArea[] = [
  {
    id: 'attention',
    accessibilityLabel: 'attention training area',
    image: focusSectionImage,
    label: MAIN_PAGE_TEXT.attention,
    route: '/areas/attention',
    style: styles.topLeftArea,
    buildingStyle: styles.topLeftBuilding,
  },
  {
    id: 'memory',
    accessibilityLabel: 'memory training area',
    image: memorySectionImage,
    label: MAIN_PAGE_TEXT.memory,
    route: '/areas/memory',
    style: styles.topRightArea,
    buildingStyle: styles.topRightBuilding,
  },
  {
    id: 'language',
    accessibilityLabel: 'language training area',
    image: languageSectionImage,
    label: MAIN_PAGE_TEXT.language,
    route: '/areas/language',
    style: styles.bottomLeftArea,
    buildingStyle: styles.bottomLeftBuilding,
  },
  {
    id: 'problem-solving',
    accessibilityLabel: 'problem solving training area',
    image: problemSolvingSectionImage,
    label: MAIN_PAGE_TEXT.problemSolving,
    route: '/areas/problem-solving',
    style: styles.bottomRightArea,
    buildingStyle: styles.bottomRightBuilding,
  },
];
