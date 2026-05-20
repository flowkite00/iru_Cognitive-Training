import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';

import backgroundImage from '@/assets/images/background2.png';
import puzzleMatchBackgroundImage from '@/assets/images/puzzle/puzzle-match-background.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameStartOverlayHost, useGameStartGate } from '@/src/shared/audio';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { PuzzleMatchPlay } from './PuzzleMatchPlay';
import { styles } from './PuzzleMatchShared.styles';
import { usePuzzleMatchPlay } from '../model/usePuzzleMatchPlay';

const PUZZLE_MATCH_PRACTICE_ROUTE = '/games/problem-solving/puzzle-match-practice' as Href;

export function PuzzleMatchGameScreen() {
  return (
    <AssignedGameGate areaId="problem-solving" gameId="puzzle-match">
      <PuzzleMatchGameContent />
    </AssignedGameGate>
  );
}

function PuzzleMatchGameContent() {
  const puzzleMatchState = usePuzzleMatchPlay();
  const [isPlayBackgroundReady, setIsPlayBackgroundReady] = useState(false);
  const startGate = useGameStartGate({
    isGameActive: puzzleMatchState.phase === 'play' && !puzzleMatchState.isSessionComplete,
    isStageReady: isPlayBackgroundReady,
    pauseGame: puzzleMatchState.pauseGame,
    resumeGame: puzzleMatchState.resumeGame,
    startGame: puzzleMatchState.startGame,
  });
  const startPractice = () => {
    router.push(PUZZLE_MATCH_PRACTICE_ROUTE);
  };
  const handlePlayBackgroundReady = () => {
    setIsPlayBackgroundReady(true);
  };

  if (puzzleMatchState.phase === 'intro') {
    return (
      <GameStartOverlayHost
        backgroundSource={puzzleMatchBackgroundImage}
        isActive={startGate.isStartGateActive}
        showStartCue={startGate.showStartCue}
      >
        <GameIntroLayout
          activeGameId="puzzle-match"
          areaId="problem-solving"
          backgroundImage={backgroundImage}
          frameless
        >
          <PuzzleMatchPlay
            {...puzzleMatchState}
            startGame={startGate.startGame}
            startPractice={startPractice}
          />
        </GameIntroLayout>
      </GameStartOverlayHost>
    );
  }

  return (
    <GameStartOverlayHost
      backgroundSource={puzzleMatchBackgroundImage}
      isActive={startGate.isStartGateActive}
      showStartCue={startGate.showStartCue}
    >
      <GameLayout
      activeGameId="puzzle-match"
      areaId="problem-solving"
      immersivePlayArea
      mainBgmPlaybackMode="game-play"
      isAttentionMonitoringActive={
        puzzleMatchState.phase === 'play' &&
        !puzzleMatchState.isPaused &&
        !startGate.isStartGateActive &&
        !puzzleMatchState.isSessionComplete
      }
      isAreaComplete={puzzleMatchState.isSessionComplete}
      isPauseBackdropActive={puzzleMatchState.isPaused && !startGate.isStartGateActive}
      isStageBackgroundReady={isPlayBackgroundReady}
      onGuidePress={puzzleMatchState.skipGame}
      onPausePress={puzzleMatchState.pauseGame}
      onResumePress={puzzleMatchState.resumeGame}
      pauseBackdropBackground={puzzleMatchBackgroundImage}
      questionTimer={puzzleMatchState.layoutTimer.question}
      remainingQuestionCount={puzzleMatchState.remainingQuestionCount}
      isPauseButtonDisabled={puzzleMatchState.isInteractionLocked}
      showPauseButton={
        puzzleMatchState.phase === 'play' &&
        !startGate.isStartGateActive &&
        !puzzleMatchState.isPaused &&
        !puzzleMatchState.isSessionComplete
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
          source={puzzleMatchBackgroundImage}
          style={styles.backgroundImage}
          transition={0}
        />
      }
      totalTimer={puzzleMatchState.layoutTimer.total}
      >
        <PuzzleMatchPlay
          {...puzzleMatchState}
          startPractice={startPractice}
        />
      </GameLayout>
    </GameStartOverlayHost>
  );
}
