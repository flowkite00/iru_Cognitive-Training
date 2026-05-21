import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';

import backgroundImage from '@/assets/images/background2.png';
import ravenMatricesBackgroundImage from '@/assets/images/raven/raven-matrices-background.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameStartOverlayHost, useGameStartGate } from '@/src/shared/audio';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { RavenMatricesPlay } from './RavenMatricesPlay';
import { styles } from './RavenMatricesShared.styles';
import { useRavenMatricesPlay } from '../model/useRavenMatricesPlay';

const RAVEN_MATRICES_PRACTICE_ROUTE = '/games/problem-solving/raven-matrices-practice' as Href;

export function RavenMatricesGameScreen() {
  return (
    <AssignedGameGate areaId="problem-solving" gameId="raven-matrices">
      <RavenMatricesGameContent />
    </AssignedGameGate>
  );
}

function RavenMatricesGameContent() {
  const ravenMatricesState = useRavenMatricesPlay();
  const [isPlayBackgroundReady, setIsPlayBackgroundReady] = useState(false);
  const startGate = useGameStartGate({
    isGameActive: ravenMatricesState.phase === 'play' && !ravenMatricesState.isSessionComplete,
    isStageReady: isPlayBackgroundReady,
    pauseGame: ravenMatricesState.pauseGame,
    resumeGame: ravenMatricesState.resumeGame,
    startGame: ravenMatricesState.startGame,
  });
  const startPractice = () => {
    router.push(RAVEN_MATRICES_PRACTICE_ROUTE);
  };
  const handlePlayBackgroundReady = () => {
    setIsPlayBackgroundReady(true);
  };

  if (ravenMatricesState.phase === 'intro') {
    return (
      <GameStartOverlayHost
        backgroundSource={ravenMatricesBackgroundImage}
        isActive={startGate.isStartGateActive}
        showStartCue={startGate.showStartCue}
      >
        <GameIntroLayout
          activeGameId="raven-matrices"
          areaId="problem-solving"
          backgroundImage={backgroundImage}
          frameless
        >
          <RavenMatricesPlay
            {...ravenMatricesState}
            startGame={startGate.startGame}
            startPractice={startPractice}
          />
        </GameIntroLayout>
      </GameStartOverlayHost>
    );
  }

  return (
    <GameStartOverlayHost
      backgroundSource={ravenMatricesBackgroundImage}
      isActive={startGate.isStartGateActive}
      showStartCue={startGate.showStartCue}
    >
      <GameLayout
      activeGameId="raven-matrices"
      areaId="problem-solving"
      immersivePlayArea
      mainBgmPlaybackMode="game-play"
      isAttentionMonitoringActive={
        ravenMatricesState.phase === 'play' &&
        !ravenMatricesState.isPaused &&
        !startGate.isStartGateActive &&
        !ravenMatricesState.isSessionComplete
      }
      isAreaComplete={ravenMatricesState.isSessionComplete}
      isPauseBackdropActive={ravenMatricesState.isPaused && !startGate.isStartGateActive}
      isStageBackgroundReady={isPlayBackgroundReady}
      onGuidePress={ravenMatricesState.skipGame}
      onPausePress={ravenMatricesState.pauseGame}
      onResumePress={ravenMatricesState.resumeGame}
      pauseBackdropBackground={ravenMatricesBackgroundImage}
      questionTimer={ravenMatricesState.layoutTimer.question}
      remainingQuestionCount={ravenMatricesState.remainingQuestionCount}
      isPauseButtonDisabled={ravenMatricesState.isInteractionLocked}
      showPauseButton={
        ravenMatricesState.phase === 'play' &&
        !startGate.isStartGateActive &&
        !ravenMatricesState.isPaused &&
        !ravenMatricesState.isSessionComplete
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
          source={ravenMatricesBackgroundImage}
          style={styles.backgroundImage}
          transition={0}
        />
      }
      totalTimer={ravenMatricesState.layoutTimer.total}
      >
        <RavenMatricesPlay
          {...ravenMatricesState}
          startPractice={startPractice}
        />
      </GameLayout>
    </GameStartOverlayHost>
  );
}
