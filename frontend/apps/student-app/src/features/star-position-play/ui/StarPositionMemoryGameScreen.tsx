import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import backgroundImage from '@/assets/images/background2.png';
import nightImage from '@/assets/images/star-position/night.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameStartOverlayHost, useGameStartGate } from '@/src/shared/audio';
import { AssetLoadingOverlay } from '@/src/shared/ui';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { StarPositionMemoryPlay } from './StarPositionMemoryPlay';
import { styles } from './StarPositionMemoryShared.styles';
import { useStarPositionMemoryPlay } from '../model/useStarPositionMemoryPlay';

const STAR_POSITION_PRACTICE_ROUTE = '/games/memory/star-position-practice' as Href;

export function StarPositionMemoryGameScreen() {
  return (
    <AssignedGameGate areaId="memory" gameId="star-position">
      <StarPositionMemoryGameContent />
    </AssignedGameGate>
  );
}

function StarPositionMemoryGameContent() {
  const starPositionState = useStarPositionMemoryPlay();
  const [isPlayBackgroundReady, setIsPlayBackgroundReady] = useState(false);
  const startGate = useGameStartGate({
    isGameActive: starPositionState.phase !== 'intro' && !starPositionState.sessionEnded,
    isStageReady: isPlayBackgroundReady,
    pauseGame: starPositionState.pauseGame,
    resumeGame: starPositionState.resumeGame,
    startGame: starPositionState.startGame,
  });
  const startPractice = useCallback(() => {
    router.push(STAR_POSITION_PRACTICE_ROUTE);
  }, []);
  const handlePlayBackgroundReady = useCallback(() => {
    setIsPlayBackgroundReady(true);
  }, []);

  if (starPositionState.phase === 'intro') {
    return (
      <GameStartOverlayHost
        backgroundSource={nightImage}
        isActive={startGate.isStartGateActive}
        showStartCue={startGate.showStartCue}
      >
        <GameIntroLayout
          activeGameId="star-position"
          areaId="memory"
          backgroundImage={backgroundImage}
          frameless
        >
          <StarPositionMemoryPlay
            {...starPositionState}
            startGame={startGate.startGame}
            startPractice={startPractice}
          />
        </GameIntroLayout>
      </GameStartOverlayHost>
    );
  }

  if (!isPlayBackgroundReady) {
    return (
      <GameStartOverlayHost
        backgroundSource={nightImage}
        isActive={startGate.isStartGateActive}
        showStartCue={startGate.showStartCue}
      >
        <View style={styles.playBackgroundLoadingScreen}>
          <Image
            cachePolicy="memory-disk"
            contentFit="cover"
            onError={handlePlayBackgroundReady}
            onLoad={handlePlayBackgroundReady}
            priority="high"
            source={nightImage}
            style={styles.preloadBackgroundImage}
            transition={0}
          />
          {!startGate.isStartGateActive ? <AssetLoadingOverlay /> : null}
        </View>
      </GameStartOverlayHost>
    );
  }

  return (
    <GameStartOverlayHost
      backgroundSource={nightImage}
      isActive={startGate.isStartGateActive}
      showStartCue={startGate.showStartCue}
    >
      <View style={styles.screenBackground}>
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          onError={handlePlayBackgroundReady}
          onLoad={handlePlayBackgroundReady}
          pointerEvents="none"
          priority="high"
          source={nightImage}
          style={styles.screenBackgroundImage}
          transition={0}
        />
        <GameLayout
          activeGameId="star-position"
          areaId="memory"
          immersivePlayArea
          mainBgmPlaybackMode="game-play"
          isAttentionMonitoringActive={
            !starPositionState.isPaused &&
            !startGate.isStartGateActive &&
            !starPositionState.sessionEnded
          }
          isAreaComplete={starPositionState.sessionEnded}
          isPauseBackdropActive={starPositionState.isPaused && !startGate.isStartGateActive}
          onGuidePress={starPositionState.skipGame}
          onPausePress={starPositionState.pauseGame}
          onResumePress={starPositionState.resumeGame}
          pauseBackdropBackground={nightImage}
          questionTimer={starPositionState.layoutTimer.question}
          remainingQuestionCount={starPositionState.remainingCount}
          isPauseButtonDisabled={
            starPositionState.roundOutcome !== null ||
            starPositionState.phase !== 'recall'
          }
          skin="attention"
          showPauseButton={
            !startGate.isStartGateActive &&
            !starPositionState.isPaused &&
            !starPositionState.sessionEnded
          }
          showTimer={false}
          softenChrome
          stageBackground={
            <Image
              cachePolicy="memory-disk"
              contentFit="cover"
              onError={handlePlayBackgroundReady}
              onLoad={handlePlayBackgroundReady}
              priority="high"
              source={nightImage}
              style={styles.nightBackground}
              transition={0}
            />
          }
          totalTimer={starPositionState.layoutTimer.total}
        >
          <StarPositionMemoryPlay
            {...starPositionState}
            startPractice={startPractice}
          />
        </GameLayout>
      </View>
    </GameStartOverlayHost>
  );
}
