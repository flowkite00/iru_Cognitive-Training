import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useState } from 'react';

import backgroundImage from '@/assets/images/background2.png';
import inferenceSpeakingBackgroundImage from '@/assets/images/inference-speaking/inference-speaking-background.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameStartOverlayHost, useGameStartGate } from '@/src/shared/audio';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { InferenceSpeakingPlay } from './InferenceSpeakingPlay';
import { styles } from './InferenceSpeakingPlay.styles';
import { useInferenceSpeakingPlay } from '../model/useInferenceSpeakingPlay';

const INFERENCE_SPEAKING_PRACTICE_ROUTE = '/games/language/inference-speaking-practice' as Href;

export function InferenceSpeakingGameScreen() {
  return (
    <AssignedGameGate areaId="language" gameId="inference-speaking">
      <InferenceSpeakingGameContent />
    </AssignedGameGate>
  );
}

function InferenceSpeakingGameContent() {
  const inferenceState = useInferenceSpeakingPlay();
  const [isPlayBackgroundReady, setIsPlayBackgroundReady] = useState(false);
  const startGate = useGameStartGate({
    isGameActive: inferenceState.phase !== 'intro' && inferenceState.phase !== 'done',
    isStageReady: isPlayBackgroundReady,
    pauseGame: inferenceState.pauseGame,
    resumeGame: inferenceState.resumeGame,
    startGame: () => inferenceState.startGame({ startPaused: true }),
  });
  const startPractice = useCallback(() => {
    router.push(INFERENCE_SPEAKING_PRACTICE_ROUTE);
  }, []);
  const handlePlayBackgroundReady = useCallback(() => {
    setIsPlayBackgroundReady(true);
  }, []);

  if (inferenceState.phase === 'intro') {
    return (
      <GameStartOverlayHost
        backgroundSource={inferenceSpeakingBackgroundImage}
        isActive={startGate.isStartGateActive}
        showStartCue={startGate.showStartCue}
      >
        <GameIntroLayout
          activeGameId="inference-speaking"
          areaId="language"
          backgroundImage={backgroundImage}
          frameless
        >
          <InferenceSpeakingPlay
            {...inferenceState}
            startGame={startGate.startGame}
            startPractice={startPractice}
          />
        </GameIntroLayout>
      </GameStartOverlayHost>
    );
  }

  return (
    <GameStartOverlayHost
      backgroundSource={inferenceSpeakingBackgroundImage}
      isActive={startGate.isStartGateActive}
      showStartCue={startGate.showStartCue}
    >
      <GameLayout
      activeGameId="inference-speaking"
      areaId="language"
      immersivePlayArea
      mainBgmPlaybackMode="game-play"
      isAttentionMonitoringActive={
        !inferenceState.isPaused &&
        !startGate.isStartGateActive &&
        inferenceState.phase !== 'done'
      }
      isAreaComplete={inferenceState.phase === 'done'}
      isPauseBackdropActive={inferenceState.isPaused && !startGate.isStartGateActive}
      isStageBackgroundReady={isPlayBackgroundReady}
      onGuidePress={inferenceState.skipGame}
      onPausePress={inferenceState.pauseGame}
      onResumePress={inferenceState.resumeGame}
      pauseBackdropBackground={inferenceSpeakingBackgroundImage}
      questionTimer={inferenceState.layoutTimer.question}
      remainingQuestionCount={inferenceState.remainingCount}
      showPauseButton={
        !startGate.isStartGateActive &&
        !inferenceState.isPaused &&
        inferenceState.phase !== 'done'
      }
      showTimer={false}
      softenChrome
      stageBackground={
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          contentPosition="left center"
          onError={handlePlayBackgroundReady}
          onLoad={handlePlayBackgroundReady}
          priority="high"
          source={inferenceSpeakingBackgroundImage}
          style={styles.backgroundImage}
          transition={0}
        />
      }
      totalTimer={inferenceState.layoutTimer.total}
      >
        <InferenceSpeakingPlay {...inferenceState} startPractice={startPractice} />
      </GameLayout>
    </GameStartOverlayHost>
  );
}

