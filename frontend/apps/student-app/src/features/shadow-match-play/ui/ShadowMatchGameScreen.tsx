import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useState } from 'react';

import backgroundImage from '@/assets/images/background2.png';
import shadowMatchBackgroundImage from '@/assets/images/shadow/shadow-match-background-ticket-office.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameStartOverlay, useGameStartGate } from '@/src/shared/audio';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { ShadowMatchPlay } from './ShadowMatchPlay';
import { styles } from './ShadowMatchShared.styles';
import { useShadowMatchPlay } from '../model/useShadowMatchPlay';

const SHADOW_MATCH_PRACTICE_ROUTE = '/games/attention/shadow-match-practice' as Href;

export function ShadowMatchGameScreen() {
  return (
    <AssignedGameGate areaId="attention" gameId="shadow-match">
      <ShadowMatchGameContent />
    </AssignedGameGate>
  );
}

function ShadowMatchGameContent() {
  const shadowMatchState = useShadowMatchPlay();
  const [isPlayBackgroundReady, setIsPlayBackgroundReady] = useState(false);
  const startGate = useGameStartGate({
    isGameActive: shadowMatchState.phase === 'playing',
    isStageReady: isPlayBackgroundReady,
    pauseGame: shadowMatchState.pauseGame,
    resumeGame: shadowMatchState.resumeGame,
    startGame: shadowMatchState.startGame,
  });
  const startPractice = useCallback(() => {
    router.push(SHADOW_MATCH_PRACTICE_ROUTE);
  }, []);
  const handlePlayBackgroundReady = useCallback(() => {
    setIsPlayBackgroundReady(true);
  }, []);

  if (shadowMatchState.phase === 'intro') {
    return (
      <GameIntroLayout
        activeGameId="shadow-match"
        areaId="attention"
        backgroundImage={backgroundImage}
        frameless
        stageOverlay={
          startGate.isStartGateActive ? (
            <GameStartOverlay
              backgroundSource={shadowMatchBackgroundImage}
              showStartCue={startGate.showStartCue}
            />
          ) : null
        }
      >
        <ShadowMatchPlay
          {...shadowMatchState}
          startGame={startGate.startGame}
          startPractice={startPractice}
        />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="shadow-match"
      areaId="attention"
      guideTextOverride={shadowMatchState.currentLevel.guideText}
      immersivePlayArea
      mainBgmPlaybackMode="game-play"
      isAttentionMonitoringActive={
        !shadowMatchState.isPaused &&
        !startGate.isStartGateActive &&
        shadowMatchState.phase !== 'done'
      }
      isAreaComplete={shadowMatchState.phase === 'done'}
      isPauseBackdropActive={shadowMatchState.isPaused && !startGate.isStartGateActive}
      isStageBackgroundReady={isPlayBackgroundReady}
      onPausePress={shadowMatchState.pauseGame}
      onResumePress={shadowMatchState.resumeGame}
      pauseBackdropBackground={shadowMatchBackgroundImage}
      questionTimer={shadowMatchState.layoutTimer.question}
      remainingQuestionCount={shadowMatchState.remainingCount}
      isPauseButtonDisabled={shadowMatchState.selectedOptionId !== null}
      showPauseButton={
        !startGate.isStartGateActive &&
        !shadowMatchState.isPaused &&
        shadowMatchState.phase === 'playing'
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
          source={shadowMatchBackgroundImage}
          style={styles.backgroundImage}
          transition={0}
        />
      }
      stageOverlay={
        startGate.isStartGateActive ? (
          <GameStartOverlay
            backgroundSource={shadowMatchBackgroundImage}
            showStartCue={startGate.showStartCue}
          />
        ) : null
      }
      totalTimer={shadowMatchState.layoutTimer.total}
    >
      <ShadowMatchPlay {...shadowMatchState} startPractice={startPractice} />
    </GameLayout>
  );
}
