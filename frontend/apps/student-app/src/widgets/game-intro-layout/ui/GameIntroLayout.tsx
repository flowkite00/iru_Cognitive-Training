import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import type { Href } from 'expo-router';
import { PropsWithChildren, ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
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
import {
  AssetLoadingOverlay,
  GAME_STAGE_HEIGHT,
  GAME_STAGE_WIDTH,
  ResponsiveStage,
} from '@/src/shared/ui';

type GameIntroLayoutProps = PropsWithChildren<{
  activeGameId: TrainingGameId;
  areaId: TrainingAreaId;
  backgroundImage?: ImageSourcePropType;
  frameless?: boolean;
  stageOverlay?: ReactNode;
}>;

const MAIN_ROUTE = '/main' as Href;
const COMPLETE_ROUTE = '/complete' as Href;

type LoadedIntroImagesState = {
  imageIds: Set<string>;
  key: string;
};

export function GameIntroLayout({
  activeGameId,
  areaId,
  backgroundImage,
  children,
  frameless = false,
  stageOverlay,
}: GameIntroLayoutProps) {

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
  const panelBackgroundImage = backgroundImage ?? introIvoryPaperTextureImage;
  const imageLoadKey = `${frameless}:${getImageSourceKey(panelBackgroundImage)}`;
  const [loadedImages, setLoadedImages] = useState<LoadedIntroImagesState>(() => ({
    imageIds: new Set(),
    key: imageLoadKey,
  }));
  const requiredImageIds = useMemo(
    () => (frameless ? ['background'] : ['background', 'shrub-left', 'shrub-right']),
    [frameless],
  );
  const areImagesReady =
    loadedImages.key === imageLoadKey &&
    requiredImageIds.every((imageId) => loadedImages.imageIds.has(imageId));

  const isLoading = !areImagesReady || !minTimePassed;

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

  const handleImageLoaded = useCallback((imageId: string) => {
    setLoadedImages((currentLoadedImages) => {
      const currentImageIds =
        currentLoadedImages.key === imageLoadKey ? currentLoadedImages.imageIds : new Set<string>();

      if (currentImageIds.has(imageId) && currentLoadedImages.key === imageLoadKey) {
        return currentLoadedImages;
      }

      const nextImageIds = new Set(currentImageIds);
      nextImageIds.add(imageId);

      return {
        imageIds: nextImageIds,
        key: imageLoadKey,
      };
    });
  }, [imageLoadKey]);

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
            onError={() => handleImageLoaded('background')}
            onLoad={() => handleImageLoaded('background')}
            pointerEvents="none"
            priority="high"
            source={panelBackgroundImage}
            style={[
              styles.panelBackground,
              frameless && styles.framelessBackground,
              isLoading && styles.hiddenElement,
            ]}
            transition={0}
          />
          {frameless && !isLoading ? (
            <View pointerEvents="none" style={styles.framelessOverlay} />
          ) : null}
          {frameless ? null : (
            <>
              <Image
                cachePolicy="memory-disk"
                contentFit="contain"
                onError={() => handleImageLoaded('shrub-left')}
                onLoad={() => handleImageLoaded('shrub-left')}
                pointerEvents="none"
                priority="high"
                source={introShrubLeftImage}
                style={[styles.shrubLeft, !areImagesReady && styles.hiddenElement]}
                transition={0}
              />
              <Image
                cachePolicy="memory-disk"
                contentFit="contain"
                onError={() => handleImageLoaded('shrub-right')}
                onLoad={() => handleImageLoaded('shrub-right')}
                pointerEvents="none"
                priority="high"
                source={introShrubRightImage}
                style={[styles.shrubRight, !areImagesReady && styles.hiddenElement]}
                transition={0}
              />
            </>
          )}
          <View style={[styles.content, isLoading && styles.hiddenElement]}>
            {children}
          </View>
          {isLoading ? <AssetLoadingOverlay /> : null}
          {stageOverlay ? <View style={styles.stageOverlay}>{stageOverlay}</View> : null}
        </View>
      </ResponsiveStage>
    </View>
  );
}

function getImageSourceKey(source: ImageSourcePropType) {
  if (typeof source === 'number') {
    return `module-${source}`;
  }

  if (typeof source === 'string') {
    return `uri-${source}`;
  }

  if (Array.isArray(source)) {
    return source.map((item) => item.uri ?? 'empty').join('|');
  }

  return source.uri ?? 'unknown';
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
  hiddenElement: {
    opacity: 0,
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
  stageOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 110,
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
