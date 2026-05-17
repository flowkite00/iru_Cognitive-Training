import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';

import backgroundImage from '@/assets/images/background2.png';
import situationalSpeakingBackgroundImage from '@/assets/images/situational-speaking/situational-speaking-background.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameStartOverlay, useGameStartGate } from '@/src/shared/audio';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { SituationalSpeakingPlay } from './SituationalSpeakingPlay';
import { styles } from './SituationalSpeakingShared.styles';
import { useSituationalSpeakingPlay } from '../model/useSituationalSpeakingPlay';

export function SituationalSpeakingGameScreen() {
  return (
    <AssignedGameGate areaId="language" gameId="situational-speaking">
      <SituationalSpeakingGameContent />
    </AssignedGameGate>
  );
}

function SituationalSpeakingGameContent() {
  const situationalSpeakingState = useSituationalSpeakingPlay();
  const [isPlayBackgroundReady, setIsPlayBackgroundReady] = useState(false);
  const startGate = useGameStartGate({
    isGameActive:
      situationalSpeakingState.phase === 'playing' &&
      situationalSpeakingState.isQuestionReady &&
      situationalSpeakingState.selectedChoiceId === null &&
      !situationalSpeakingState.sessionEnded,
    isStageReady: isPlayBackgroundReady,
    pauseGame: situationalSpeakingState.pauseGame,
    resumeGame: situationalSpeakingState.resumeGame,
    startGame: situationalSpeakingState.startGame,
  });
  const startPractice = () => {
    router.push('/games/language/situational-speaking-practice');
  };
  const handlePlayBackgroundReady = () => {
    setIsPlayBackgroundReady(true);
  };

  if (situationalSpeakingState.phase === 'intro') {
    return (
      <GameIntroLayout
        activeGameId="situational-speaking"
        areaId="language"
        backgroundImage={backgroundImage}
        frameless
        stageOverlay={
          startGate.isStartGateActive ? (
            <GameStartOverlay
              backgroundSource={situationalSpeakingBackgroundImage}
              showStartCue={startGate.showStartCue}
            />
          ) : null
        }
      >
        <SituationalSpeakingPlay
          {...situationalSpeakingState}
          startGame={startGate.startGame}
          startPractice={startPractice}
        />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="situational-speaking"
      areaId="language"
      immersivePlayArea
      isAttentionMonitoringActive={
        !situationalSpeakingState.isPaused &&
        !startGate.isStartGateActive &&
        situationalSpeakingState.phase === 'playing'
      }
      isAreaComplete={situationalSpeakingState.sessionEnded}
      isPauseBackdropActive={situationalSpeakingState.isPaused && !startGate.isStartGateActive}
      isStageBackgroundReady={isPlayBackgroundReady}
      onPausePress={situationalSpeakingState.pauseGame}
      onResumePress={situationalSpeakingState.resumeGame}
      pauseBackdropBackground={situationalSpeakingBackgroundImage}
      questionTimer={situationalSpeakingState.layoutTimer.question}
      remainingQuestionCount={situationalSpeakingState.remainingCount}
      isPauseButtonDisabled={
        !situationalSpeakingState.isQuestionReady ||
        situationalSpeakingState.selectedChoiceId !== null
      }
      showPauseButton={
        !startGate.isStartGateActive &&
        !situationalSpeakingState.isPaused &&
        situationalSpeakingState.phase === 'playing' &&
        !situationalSpeakingState.sessionEnded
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
          source={situationalSpeakingBackgroundImage}
          style={styles.backgroundImage}
          transition={0}
        />
      }
      stageOverlay={
        startGate.isStartGateActive ? (
          <GameStartOverlay
            backgroundSource={situationalSpeakingBackgroundImage}
            showStartCue={startGate.showStartCue}
          />
        ) : null
      }
      totalTimer={situationalSpeakingState.layoutTimer.total}
    >
      <SituationalSpeakingPlay {...situationalSpeakingState} startPractice={startPractice} />
    </GameLayout>
  );
}
