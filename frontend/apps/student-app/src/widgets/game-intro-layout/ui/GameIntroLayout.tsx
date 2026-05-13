import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import type { Href } from 'expo-router';
import { PropsWithChildren, useCallback, useEffect } from 'react';
import { BackHandler, StyleSheet, View, type ImageSourcePropType } from 'react-native';

import introShrubLeftImage from '@/assets/images/intro/intro-shrub-left.png';
import introShrubRightImage from '@/assets/images/intro/intro-shrub-right.png';
import introSkyPaperTextureImage from '@/assets/images/intro/intro-sky-paper-texture.png';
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
  const activeGame = getTrainingGame(areaId, activeGameId);
  const assignedGame = getAssignedTrainingGame(areaId);
  const flowState = getTrainingFlowState();
  const isPlayableArea = isTrainingAreaPlayable(areaId);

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
        <View style={[styles.panel, frameless && styles.framelessPanel]}>
          <Image
            cachePolicy="memory-disk"
            contentFit="cover"
            pointerEvents="none"
            source={backgroundImage ?? introSkyPaperTextureImage}
            style={[styles.panelBackground, frameless && styles.framelessBackground]}
            transition={0}
          />
          {frameless ? <View pointerEvents="none" style={styles.framelessOverlay} /> : null}
          {frameless ? null : (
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
          <View style={styles.content}>{children}</View>
        </View>
      </ResponsiveStage>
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
    borderColor: '#242424',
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
