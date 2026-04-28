import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ImageBackground,
  ImageSourcePropType,
  ImageStyle,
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
import type { TrainingAreaId, TrainingAreaRoute } from '@/src/entities/training-game';
import {
  clearSessionFlow,
  getActiveTrainingAreaId,
  getAssignedTrainingGame,
  getTrainingFlowState,
} from '@/src/features/session-flow/model/store';

import { preloadMainPageAssets } from '../model/preloadMainPageAssets';
import { styles } from './MainPage.styles';

type MainArea = {
  id: TrainingAreaId;
  accessibilityLabel: string;
  image: ImageSourcePropType;
  label: string;
  route: TrainingAreaRoute;
  style: StyleProp<ViewStyle>;
  buildingStyle: StyleProp<ImageStyle>;
};

const LOGIN_ROUTE = '/' as const;
const COMPLETE_ROUTE = '/complete' as const;
const MAIN_PAGE_TEXT = {
  attention: '\uC8FC\uC758\uB825',
  backToLogin: '\uCC98\uC74C\uC73C\uB85C',
  language: '\uC5B8\uC5B4',
  memory: '\uAE30\uC5B5\uB825',
  problemSolving: '\uBB38\uC81C\uD574\uACB0',
} as const;

export function MainPage() {
  const [, setFocusRevision] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setFocusRevision((revision) => revision + 1);
    }, []),
  );

  const flowState = getTrainingFlowState();
  const activeAreaId = getActiveTrainingAreaId();

  useEffect(() => {
    void preloadMainPageAssets();
  }, []);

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
      return;
    }

    const assignedGame = getAssignedTrainingGame(area.id);

    if (!assignedGame) {
      return;
    }

    router.push({ pathname: assignedGame.route });
  };

  const handleLoginDebugPress = () => {
    clearSessionFlow();
    router.replace(LOGIN_ROUTE);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.stage}>
        <ImageBackground source={backgroundImage} resizeMode="stretch" style={styles.map}>
          {MAIN_AREAS.map((area) => {
            const isEnabled = !flowState || activeAreaId === area.id;

            return (
              <Pressable
                accessibilityLabel={area.accessibilityLabel}
                accessibilityRole="button"
                accessibilityState={{ disabled: !isEnabled }}
                disabled={!isEnabled}
                key={area.id}
                onPress={() => handleAreaPress(area)}
                style={({ pressed }) => [
                  styles.area,
                  area.style,
                  flowState && activeAreaId === area.id && styles.areaActive,
                  !isEnabled && styles.areaDisabled,
                  pressed && isEnabled && styles.areaPressed,
                ]}
              >
                <Image
                  cachePolicy="memory-disk"
                  contentFit="contain"
                  priority="high"
                  source={area.image}
                  style={[styles.building, area.buildingStyle]}
                  transition={0}
                />
                <Text style={[styles.areaLabel, !isEnabled && styles.areaLabelDisabled]}>
                  {area.label}
                </Text>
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
