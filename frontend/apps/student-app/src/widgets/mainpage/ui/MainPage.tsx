import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  ImageBackground,
  ImageStyle,
  ImageSourcePropType,
  LayoutChangeEvent,
  Pressable,
  StyleProp,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import backgroundImage from '@/assets/images/background.png';
import focusSectionImage from '@/assets/images/mainpage/focus-section.png';
import focusSignImage from '@/assets/images/mainpage/focus.png';
import languageSectionImage from '@/assets/images/mainpage/language-section.png';
import languageSignImage from '@/assets/images/mainpage/language.png';
import memorySectionImage from '@/assets/images/mainpage/memory-section.png';
import memorySignImage from '@/assets/images/mainpage/memory.png';
import noBadgeImage from '@/assets/images/mainpage/no.png';
import okBadgeImage from '@/assets/images/mainpage/ok.png';
import problemSolvingSectionImage from '@/assets/images/mainpage/problem-solving-section.png';
import problemSignImage from '@/assets/images/mainpage/problem.png';
import sunImage from '@/assets/images/mainpage/sun.png';
import type { TrainingAreaId, TrainingAreaRoute } from '@/src/entities/training-game';
import { resetCompletedRewardProgress } from '@/src/features/reward/model/rewardProgress';
import { reconcileActiveTrainingSession } from '@/src/features/session-flow/model/activeTrainingSessionGuard';
import { preloadTrainingGameAssets } from '@/src/features/session-flow/model/preloadTrainingGameAssets';
import {
  clearSessionFlow,
  getAssignedTrainingGame,
  useSessionFlowStore,
} from '@/src/features/session-flow/model/store';
import {
  AssetLoadingOverlay,
  GAME_STAGE_HEIGHT,
  GAME_STAGE_WIDTH,
  ResponsiveStage,
} from '@/src/shared/ui';

import { styles } from './MainPage.styles';
import { preloadMainPageAssets } from '../model/preloadMainPageAssets';

type MainArea = {
  id: TrainingAreaId;
  accessibilityLabel: string;
  image: ImageSourcePropType;
  label: string;
  route: TrainingAreaRoute;
  signImage: ImageSourcePropType;
  signStyle: StyleProp<ImageStyle>;
  style: StyleProp<ViewStyle>;
  buildingStyle: StyleProp<ViewStyle>;
};

const REWARD_STAMP_ROUTE = {
  params: { mode: 'stamp' },
  pathname: '/reward',
} as const;
const MAIN_PAGE_TEXT = {
  attention: '주의력',
  gameStart: '게임 시작하기',
  language: '언어',
  memory: '기억력',
  problemSolving: '문제해결',
  startScreen: '시작화면',
} as const;
const SUN_ENCOURAGEMENT_MESSAGES = [
  '주의력 게임부터 시작해볼까요?',
  '좋아요, 이번엔 기억력을 반짝 깨워볼까요?',
  '언어 놀이로 말의 힘을 꺼내봐요!',
  '이제 마지막 문제해결 게임이에요! 화이팅!',
] as const;

const LOCKED_AREA_MESSAGES: Record<TrainingAreaId, string> = {
  attention: '주의력 놀이는 지금 바로 시작할 수 있어요!',
  language: '언어 놀이는 조금만 더 놀면 열릴 거예요.',
  memory: '기억력 놀이는 조금만 더 놀면 열릴 거예요.',
  'problem-solving': '문제해결 놀이는 조금만 더 놀면 열릴 거예요.',
};

const COMPLETED_AREA_MESSAGES: Record<TrainingAreaId, string> = {
  attention: '주의력 놀이는 이미 해결했어요~',
  language: '언어 놀이는 이미 해결했어요~',
  memory: '기억력 놀이는 이미 해결했어요~',
  'problem-solving': '문제해결 놀이는 이미 해결했어요~',
};

const MAIN_PAGE_VISIBLE_IMAGE_IDS = [
  'background',
  'sun',
  'attention-building',
  'attention-sign',
  'memory-building',
  'memory-sign',
  'language-building',
  'language-sign',
  'problem-solving-building',
  'problem-solving-sign',
] as const;
const MAIN_PAGE_VISIBLE_IMAGE_IDS_WITH_LOCKED_BADGE = [
  ...MAIN_PAGE_VISIBLE_IMAGE_IDS,
  'locked-badge',
] as const;
const MAIN_PAGE_VISIBLE_IMAGE_IDS_WITH_COMPLETED_BADGE = [
  ...MAIN_PAGE_VISIBLE_IMAGE_IDS,
  'completed-badge',
] as const;
const MAIN_PAGE_VISIBLE_IMAGE_IDS_WITH_STATUS_BADGES = [
  ...MAIN_PAGE_VISIBLE_IMAGE_IDS,
  'locked-badge',
  'completed-badge',
] as const;

export function MainPage() {
  const [areMainPageAssetsReady, setAreMainPageAssetsReady] = useState(false);
  const [loadedImageIds, setLoadedImageIds] = useState<Set<string>>(() => new Set());
  const [stageWidth, setStageWidth] = useState(0);
  const [, setFocusRevision] = useState(0);
  const [isStartingGame, setIsStartingGame] = useState(false);
  const [lockedAreaMessage, setLockedAreaMessage] = useState<string | null>(null);
  const isStartingGameRef = useRef(false);
  const sunFloat = useMemo(() => new Animated.Value(0), []);
  const activeAreaFloat = useMemo(() => new Animated.Value(0), []);
  const guideEntrance = useMemo(() => new Animated.Value(0), []);
  const isCompactGuide = stageWidth > 0 && stageWidth < 640;
  const flowState = useSessionFlowStore(state => state.trainingFlow);
  const faceRecognitionResult = useSessionFlowStore(state => state.faceRecognitionResult);
  const selectedChildId = useSessionFlowStore(state => state.ageSession?.childId ?? null);
  const selectedTrainingAssignmentId = useSessionFlowStore(
    state => state.ageSession?.trainingAssignmentId ?? null,
  );
  const selectedTrainingSessionId = flowState?.trainingSessionId ?? null;
  const selectedTrainingCompletedAt = flowState?.completedAt ?? null;
  const shouldReturnToAgeEntry = flowState == null && selectedChildId == null;

  useFocusEffect(
    useCallback(() => {
      isStartingGameRef.current = false;
      setIsStartingGame(false);
      setFocusRevision((revision) => revision + 1);

      let isCancelled = false;

      const validateActiveSession = async () => {
        if (
          !selectedChildId ||
          !selectedTrainingSessionId ||
          selectedTrainingCompletedAt
        ) {
          return;
        }

        try {
          const result = await reconcileActiveTrainingSession({
            childId: selectedChildId,
            expectedTrainingAssignmentId: selectedTrainingAssignmentId,
            expectedTrainingSessionId: selectedTrainingSessionId,
          });

          if (isCancelled) {
            return;
          }

          if (result.status === 'missing') {
            router.replace('/session');
            return;
          }

          if (result.status === 'replaced') {
            router.replace('/main');
          }
        } catch (error) {
          console.warn('[student-app] failed to validate main active training session', error);

          if (!isCancelled) {
            router.replace('/session');
          }
        }
      };

      void validateActiveSession();

      return () => {
        isCancelled = true;
      };
    }, [
      selectedChildId,
      selectedTrainingAssignmentId,
      selectedTrainingCompletedAt,
      selectedTrainingSessionId,
    ]),
  );

  const activeAreaId = flowState?.completedAt
    ? null
    : flowState?.areaOrder[flowState.completedAreaIds.length] ?? null;
  const hasLockedArea = MAIN_AREAS.some((area) => {
    const isCompleted = Boolean(flowState?.completedAreaIds.includes(area.id));

    return Boolean(flowState && activeAreaId !== area.id && !isCompleted);
  });
  const hasCompletedArea = Boolean(flowState?.completedAreaIds.length);
  const requiredImageIds =
    hasLockedArea && hasCompletedArea
      ? MAIN_PAGE_VISIBLE_IMAGE_IDS_WITH_STATUS_BADGES
      : hasLockedArea
        ? MAIN_PAGE_VISIBLE_IMAGE_IDS_WITH_LOCKED_BADGE
        : hasCompletedArea
          ? MAIN_PAGE_VISIBLE_IMAGE_IDS_WITH_COMPLETED_BADGE
          : MAIN_PAGE_VISIBLE_IMAGE_IDS;
  const areVisibleImagesReady =
    areMainPageAssetsReady && requiredImageIds.every((imageId) => loadedImageIds.has(imageId));
  const loadingMessage = isStartingGame
    ? '게임을 준비하고 있어요. 잠시만 기다려주세요'
    : '잠시만 기다려주세요';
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
  const activeAreaTranslateY = useMemo(
    () =>
      activeAreaFloat.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -8],
      }),
    [activeAreaFloat],
  );
  const activeAreaScale = useMemo(
    () =>
      activeAreaFloat.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.025],
      }),
    [activeAreaFloat],
  );

  useEffect(() => {
    let isMounted = true;

    preloadMainPageAssets().then((preloaded) => {
      if (!preloaded) {
        console.warn('[student-app] continuing after main page asset preload failed');
      }
    }).catch((error: unknown) => {
      console.warn('[student-app] failed to preload main page assets', error);
    }).finally(() => {
      if (isMounted) {
        setAreMainPageAssetsReady(true);
      }
    });

    return () => {
      isMounted = false;
    };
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
    const activeFloatAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(activeAreaFloat, {
          duration: 1450,
          easing: Easing.inOut(Easing.sin),
          toValue: 1,
          useNativeDriver: true,
        }),
        Animated.timing(activeAreaFloat, {
          duration: 1450,
          easing: Easing.inOut(Easing.sin),
          toValue: 0,
          useNativeDriver: true,
        }),
      ]),
    );

    floatAnimation.start();
    activeFloatAnimation.start();

    return () => {
      floatAnimation.stop();
      activeFloatAnimation.stop();
    };
  }, [activeAreaFloat, guideEntrance, sunFloat]);

  useEffect(() => {
    if (shouldReturnToAgeEntry) {
      router.replace('/age');
      return;
    }

    if (flowState?.completedAt) {
      router.replace(REWARD_STAMP_ROUTE);
    }
  }, [flowState?.completedAt, shouldReturnToAgeEntry]);

  const handleAreaPress = async (area: MainArea) => {
    if (isStartingGameRef.current || isStartingGame) {
      return;
    }

    if (shouldReturnToAgeEntry) {
      router.replace('/age');
      return;
    }

    if (!flowState) {
      resetCompletedRewardProgress();
      router.push({ pathname: area.route });
      return;
    }

    if (flowState.completedAreaIds.includes(area.id)) {
      setLockedAreaMessage(COMPLETED_AREA_MESSAGES[area.id]);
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

    if (selectedChildId && selectedTrainingSessionId) {
      try {
        const result = await reconcileActiveTrainingSession({
          childId: selectedChildId,
          expectedTrainingAssignmentId: selectedTrainingAssignmentId,
          expectedTrainingSessionId: selectedTrainingSessionId,
        });

        if (result.status === 'missing') {
          router.replace('/session');
          return;
        }

        if (result.status === 'replaced') {
          void preloadTrainingGameAssets(area.id, assignedGame.id);
          router.replace('/main');
          return;
        }
      } catch (error) {
        console.warn('[student-app] failed to validate main active training session before start', error);
        router.replace('/session');
        return;
      }
    }

    if (!faceRecognitionResult) {
      isStartingGameRef.current = true;
      setIsStartingGame(true);
      setTimeout(() => {
        void preloadTrainingGameAssets(area.id, assignedGame.id);
        router.push({
          pathname: '/face-check',
          params: { returnTo: assignedGame.route },
        });
      }, 50);
      return;
    }

    isStartingGameRef.current = true;
    setIsStartingGame(true);
    setTimeout(() => {
      void preloadTrainingGameAssets(area.id, assignedGame.id);
      router.push({ pathname: assignedGame.route });
    }, 50);
  };

  const handleStageLayout = useCallback((event: LayoutChangeEvent) => {
    const nextStageWidth = Math.round(event.nativeEvent.layout.width);

    setStageWidth((currentStageWidth) =>
      Math.abs(currentStageWidth - nextStageWidth) > 1 ? nextStageWidth : currentStageWidth,
    );
  }, []);

  const handleStartScreenPress = useCallback(() => {
    clearSessionFlow();
    router.dismissAll();
    router.replace('/age');
  }, []);

  const handleImageLoaded = useCallback((imageId: string) => {
    setLoadedImageIds((currentImageIds) => {
      if (currentImageIds.has(imageId)) {
        return currentImageIds;
      }

      const nextImageIds = new Set(currentImageIds);
      nextImageIds.add(imageId);

      return nextImageIds;
    });
  }, []);

  if (!areMainPageAssetsReady) {
    return (
      <View style={styles.screen}>
        <AssetLoadingOverlay />
      </View>
    );
  }

  if (shouldReturnToAgeEntry) {
    return (
      <View style={styles.screen}>
        <AssetLoadingOverlay />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ResponsiveStage
        height={GAME_STAGE_HEIGHT}
        onStageLayout={handleStageLayout}
        stageStyle={styles.stage}
        width={GAME_STAGE_WIDTH}
      >
        <ImageBackground
          onError={() => handleImageLoaded('background')}
          onLoad={() => handleImageLoaded('background')}
          resizeMode="stretch"
          source={backgroundImage}
          style={[styles.map, !areVisibleImagesReady && styles.mapHidden]}
        >
          <Pressable
            accessibilityLabel={MAIN_PAGE_TEXT.startScreen}
            accessibilityRole="button"
            disabled={!areVisibleImagesReady || isStartingGame}
            onPress={handleStartScreenPress}
            style={({ pressed }) => [
              styles.startScreenButton,
              pressed && styles.startScreenButtonPressed,
            ]}
          >
            <Text style={styles.startScreenButtonText}>{MAIN_PAGE_TEXT.startScreen}</Text>
          </Pressable>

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
                onError={() => handleImageLoaded('sun')}
                onLoad={() => handleImageLoaded('sun')}
                priority="high"
                source={sunImage}
                style={[styles.sunMascot, isCompactGuide && styles.sunMascotCompact]}
                transition={0}
              />
            </Animated.View>
            <View style={[styles.sunSpeechBubble, isCompactGuide && styles.sunSpeechBubbleCompact]}>
              <Text style={[styles.sunSpeechText, isCompactGuide && styles.sunSpeechTextCompact]}>
                {sunMessage}
              </Text>
            </View>
          </Animated.View>

          {MAIN_AREAS.map((area) => {
            const isEnabled = !flowState || activeAreaId === area.id;
            const isCompleted = Boolean(flowState?.completedAreaIds.includes(area.id));
            const isLocked = !isEnabled && !isCompleted;
            const isActive = Boolean(flowState && activeAreaId === area.id && !isCompleted);

            return (
              <Pressable
                accessibilityLabel={area.accessibilityLabel}
                accessibilityRole="button"
                accessibilityState={{ disabled: !areVisibleImagesReady || isStartingGame }}
                disabled={!areVisibleImagesReady || isStartingGame}
                key={area.id}
                onPress={() => handleAreaPress(area)}
                style={({ pressed }) => [
                  styles.area,
                  area.style,
                  isActive && styles.areaActive,
                  pressed && styles.areaPressed,
                ]}
              >
                <Animated.View
                  style={[
                    styles.areaContent,
                    isActive && {
                      transform: [
                        { translateY: activeAreaTranslateY },
                        { scale: activeAreaScale },
                      ],
                    },
                  ]}
                >
                  <View style={[styles.building, area.buildingStyle]}>
                    <Image
                      cachePolicy="memory-disk"
                      contentFit="contain"
                      onError={() => handleImageLoaded(`${area.id}-building`)}
                      onLoad={() => handleImageLoaded(`${area.id}-building`)}
                      priority="high"
                      source={area.image}
                      style={[
                        styles.buildingImage,
                        isLocked && styles.buildingImageLocked,
                        isCompleted && styles.buildingImageCompleted,
                      ]}
                      transition={0}
                    />
                    {isLocked && (
                      <Image
                        cachePolicy="memory-disk"
                        contentFit="contain"
                        pointerEvents="none"
                        priority="high"
                        source={area.image}
                        style={[styles.buildingImage, styles.buildingLockedTint]}
                        tintColor="#d4bd55"
                        transition={0}
                      />
                    )}
                  </View>
                  <Image
                    cachePolicy="memory-disk"
                    contentFit="contain"
                    onError={() => handleImageLoaded(`${area.id}-sign`)}
                    onLoad={() => handleImageLoaded(`${area.id}-sign`)}
                    pointerEvents="none"
                    priority="high"
                    source={area.signImage}
                    style={[
                      styles.areaSign,
                      area.signStyle,
                      isLocked && styles.areaSignLocked,
                      isCompleted && styles.areaSignCompleted,
                    ]}
                    transition={0}
                  />
                  {isCompleted && (
                    <Image
                      cachePolicy="memory-disk"
                      contentFit="contain"
                      onError={() => handleImageLoaded('completed-badge')}
                      onLoad={() => handleImageLoaded('completed-badge')}
                      pointerEvents="none"
                      priority="high"
                      source={okBadgeImage}
                      style={styles.areaCompletedBadge}
                      transition={0}
                    />
                  )}
                  {isLocked && (
                    <Image
                      cachePolicy="memory-disk"
                      contentFit="contain"
                      onError={() => handleImageLoaded('locked-badge')}
                      onLoad={() => handleImageLoaded('locked-badge')}
                      priority="high"
                      source={noBadgeImage}
                      style={[styles.areaStatusBadge, styles.areaStatusBadgeLocked]}
                      transition={0}
                    />
                  )}
                </Animated.View>
              </Pressable>
            );
          })}
        </ImageBackground>
      </ResponsiveStage>
      {!areVisibleImagesReady || isStartingGame ? (
        <AssetLoadingOverlay message={loadingMessage} />
      ) : null}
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
    signImage: focusSignImage,
    signStyle: styles.topLeftSign,
    style: styles.topLeftArea,
    buildingStyle: styles.topLeftBuilding,
  },
  {
    id: 'memory',
    accessibilityLabel: 'memory training area',
    image: memorySectionImage,
    label: MAIN_PAGE_TEXT.memory,
    route: '/areas/memory',
    signImage: memorySignImage,
    signStyle: styles.topRightSign,
    style: styles.topRightArea,
    buildingStyle: styles.topRightBuilding,
  },
  {
    id: 'language',
    accessibilityLabel: 'language training area',
    image: languageSectionImage,
    label: MAIN_PAGE_TEXT.language,
    route: '/areas/language',
    signImage: languageSignImage,
    signStyle: styles.bottomLeftSign,
    style: styles.bottomLeftArea,
    buildingStyle: styles.bottomLeftBuilding,
  },
  {
    id: 'problem-solving',
    accessibilityLabel: 'problem solving training area',
    image: problemSolvingSectionImage,
    label: MAIN_PAGE_TEXT.problemSolving,
    route: '/areas/problem-solving',
    signImage: problemSignImage,
    signStyle: styles.bottomRightSign,
    style: styles.bottomRightArea,
    buildingStyle: styles.bottomRightBuilding,
  },
];
