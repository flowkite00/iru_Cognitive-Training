import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import type { Href } from 'expo-router';
import { PropsWithChildren, useCallback, useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View, type ImageSourcePropType } from 'react-native';

import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import introShrubLeftImage from '@/assets/images/intro/intro-shrub-left.png';
import introShrubRightImage from '@/assets/images/intro/intro-shrub-right.png';
import loadActiveImage from '@/assets/images/loading/load_1.png';
import loadInactiveImage from '@/assets/images/loading/load_2.png';
import {
  getTrainingGame,
  type TrainingAreaId,
  type TrainingGameId,
} from '@/src/entities/training-game';
import {
  getAssignedTrainingGame,
  getTrainingFlowState,
  isTrainingAreaPlayable,
} from '@/src/features/session-flow/model/store';
import { GAME_STAGE_HEIGHT, GAME_STAGE_WIDTH, ResponsiveStage } from '@/src/shared/ui';

type GameIntroLayoutProps = PropsWithChildren<{
  activeGameId: TrainingGameId;
  areaId: TrainingAreaId;
  backgroundImage?: ImageSourcePropType;
  frameless?: boolean;
}>;

const MAIN_ROUTE = '/main' as Href;
const COMPLETE_ROUTE = '/complete' as Href;

export function GameIntroLayout({
  activeGameId,
  areaId,
  backgroundImage,
  children,
  frameless = false,
}: GameIntroLayoutProps) {
  // background2.png 로딩 완료 여부
  const [bgLoaded, setBgLoaded] = useState(!backgroundImage);
  // 최소 로딩 표시 시간 (캐시 히트 시에도 코끼리가 짧게라도 보임)
  const [minTimePassed, setMinTimePassed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMinTimePassed(true), 2500);
    return () => clearTimeout(timer);
  }, []);

  const activeGame = getTrainingGame(areaId, activeGameId);
  const assignedGame = getAssignedTrainingGame(areaId);
  const flowState = getTrainingFlowState();
  const isPlayableArea = isTrainingAreaPlayable(areaId);

  const isLoading = !bgLoaded || !minTimePassed;

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);

      return () => subscription.remove();
    }, []),
  );

  useEffect(() => {
    if (flowState?.completedAt) {
      router.replace(COMPLETE_ROUTE);
      return;
    }

    if (!isPlayableArea) {
      router.replace(MAIN_ROUTE);
      return;
    }

    if (assignedGame && activeGameId !== assignedGame.id) {
      router.replace(assignedGame.route);
      return;
    }

    if (!activeGame) {
      router.replace(MAIN_ROUTE);
    }
  }, [activeGame, activeGameId, assignedGame, flowState?.completedAt, isPlayableArea]);

  if (!activeGame || flowState?.completedAt || !isPlayableArea) {
    return null;
  }

  return (
    <View style={styles.screen}>
      <ResponsiveStage
        height={GAME_STAGE_HEIGHT}
        stageStyle={[styles.stage, frameless && styles.framelessStage]}
        width={GAME_STAGE_WIDTH}
      >
        <View style={[styles.panel, (frameless || isLoading) && styles.framelessPanel]}>
          <Image
            cachePolicy="memory-disk"
            contentFit="cover"
            pointerEvents="none"
            source={isLoading ? introIvoryPaperTextureImage : (backgroundImage ?? introIvoryPaperTextureImage)}
            style={[styles.panelBackground, (frameless || isLoading) && styles.framelessBackground]}
            transition={0}
          />
          {/* background2.png를 숨겨서 preload - 로딩 완료 시 코끼리 → 인트로 전환 */}
          {isLoading && backgroundImage ? (
            <Image
              cachePolicy="memory-disk"
              contentFit="cover"
              onLoad={() => setBgLoaded(true)}
              pointerEvents="none"
              source={backgroundImage}
              style={[styles.panelBackground, styles.framelessBackground, { opacity: 0 }]}
              transition={0}
            />
          ) : null}
          {frameless && !isLoading ? <View pointerEvents="none" style={styles.framelessOverlay} /> : null}
          {frameless || isLoading ? null : (
            <>
              <Image
                cachePolicy="memory-disk"
                contentFit="contain"
                pointerEvents="none"
                source={introShrubLeftImage}
                style={styles.shrubLeft}
                transition={0}
              />
              <Image
                cachePolicy="memory-disk"
                contentFit="contain"
                pointerEvents="none"
                source={introShrubRightImage}
                style={styles.shrubRight}
                transition={0}
              />
            </>
          )}
          <View style={styles.content}>
            {isLoading ? <ElephantLoader /> : children}
          </View>
        </View>
      </ResponsiveStage>
    </View>
  );
}

function ElephantLoader() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % 3);
    }, 900);
    return () => clearInterval(timer);
  }, []);

  return (
    <View style={loadingStyles.container}>
      {([0, 1, 2] as const).map((index) => (
        <Image
          key={index}
          contentFit="contain"
          pointerEvents="none"
          source={index === activeIndex ? loadActiveImage : loadInactiveImage}
          style={[
            loadingStyles.elephant,
            index === activeIndex && loadingStyles.elephantActive,
          ]}
          transition={0}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    zIndex: 2,
  },
  framelessBackground: {
    borderRadius: 0,
  },
  framelessPanel: {
    borderRadius: 0,
    borderWidth: 0,
  },
  framelessOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.34)',
    zIndex: 1,
  },
  framelessStage: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  panel: {
    borderColor: '#d9c27a',
    borderRadius: 18,
    borderWidth: 2,
    flex: 1,
    overflow: 'visible',
    position: 'relative',
  },
  panelBackground: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 16,
  },
  screen: {
    alignItems: 'center',
    backgroundColor: 'transparent',
    flex: 1,
    justifyContent: 'center',
  },
  shrubLeft: {
    bottom: '-8%',
    height: '46%',
    left: '-8%',
    position: 'absolute',
    width: '43%',
    zIndex: 1,
  },
  shrubRight: {
    bottom: '-8%',
    height: '47%',
    position: 'absolute',
    right: '-7%',
    width: '40%',
    zIndex: 1,
  },
  stage: {
    aspectRatio: 16 / 10,
    maxHeight: '100%',
    maxWidth: '100%',
    paddingHorizontal: '5.5%',
    paddingVertical: '4.3%',
    width: '100%',
  },
});

const loadingStyles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 32,
    justifyContent: 'center',
  },
  elephant: {
    height: 160,
    opacity: 0.4,
    width: 160,
  },
  elephantActive: {
    height: 200,
    opacity: 1,
    width: 200,
  },
});
