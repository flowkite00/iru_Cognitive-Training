import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import backgroundImage from '@/assets/images/background2.png';
import hanoiBackgroundImage from '@/assets/images/hanoi/hanoi-background.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameStartOverlayHost, useGameStartGate } from '@/src/shared/audio';
import { AssetLoadingOverlay } from '@/src/shared/ui';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { TowerOfHanoiPlay } from './TowerOfHanoiPlay';
import { styles } from './TowerOfHanoiPlay.styles';
import { useTowerOfHanoiPlay } from '../model/useTowerOfHanoiPlay';

const TOWER_OF_HANOI_PRACTICE_ROUTE = '/games/problem-solving/tower-of-hanoi-practice' as Href;

export function TowerOfHanoiGameScreen() {
  return (
    <AssignedGameGate areaId="problem-solving" gameId="tower-of-hanoi">
      <TowerOfHanoiGameContent />
    </AssignedGameGate>
  );
}

function TowerOfHanoiGameContent() {
  const hanoiState = useTowerOfHanoiPlay({ disableTimeLimit: true });
  const [isPlayBackgroundReady, setIsPlayBackgroundReady] = useState(false);
  const startGate = useGameStartGate({
    isGameActive: hanoiState.phase === 'playing',
    isStageReady: isPlayBackgroundReady,
    pauseGame: hanoiState.pauseGame,
    resumeGame: hanoiState.resumeGame,
    startGame: hanoiState.startGame,
  });
  const startPractice = useCallback(() => {
    router.push(TOWER_OF_HANOI_PRACTICE_ROUTE);
  }, []);
  const handlePlayBackgroundReady = useCallback(() => {
    setIsPlayBackgroundReady(true);
  }, []);

  if (hanoiState.phase === 'intro') {
    return (
      <GameStartOverlayHost
        backgroundSource={hanoiBackgroundImage}
        isActive={startGate.isStartGateActive}
        showStartCue={startGate.showStartCue}
      >
        <GameIntroLayout
          activeGameId="tower-of-hanoi"
          areaId="problem-solving"
          backgroundImage={backgroundImage}
          frameless
        >
          <TowerOfHanoiPlay
            {...hanoiState}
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
        backgroundSource={hanoiBackgroundImage}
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
            source={hanoiBackgroundImage}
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
      backgroundSource={hanoiBackgroundImage}
      isActive={startGate.isStartGateActive}
      showStartCue={startGate.showStartCue}
    >
      <GameLayout
      activeGameId="tower-of-hanoi"
      areaId="problem-solving"
      immersivePlayArea
      mainBgmPlaybackMode="game-play"
      isAttentionMonitoringActive={
        !hanoiState.isPaused &&
        !startGate.isStartGateActive &&
        hanoiState.phase === 'playing'
      }
      isAreaComplete={hanoiState.phase === 'cleared' || hanoiState.phase === 'timed-out'}
      isPauseBackdropActive={hanoiState.isPaused && !startGate.isStartGateActive}
      onGuidePress={hanoiState.skipGame}
      onPausePress={hanoiState.pauseGame}
      onResumePress={hanoiState.resumeGame}
      pauseBackdropBackground={hanoiBackgroundImage}
      questionTimer={hanoiState.layoutTimer.question}
      remainingQuestionCount={hanoiState.remainingCount}
      showPauseButton={
        !startGate.isStartGateActive &&
        !hanoiState.isPaused &&
        hanoiState.phase === 'playing'
      }
      showTimer={false}
      softenChrome
      stageBackground={
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          contentPosition="bottom center"
          onError={handlePlayBackgroundReady}
          onLoad={handlePlayBackgroundReady}
          priority="high"
          source={hanoiBackgroundImage}
          style={styles.backgroundImage}
          transition={0}
        />
      }
      totalTimer={hanoiState.layoutTimer.total}
      >
        <TowerOfHanoiPlay {...hanoiState} startPractice={startPractice} />
      </GameLayout>
    </GameStartOverlayHost>
  );
}
