import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';

import backgroundImage from '@/assets/images/background2.png';
import puzzleMatchBackgroundImage from '@/assets/images/puzzle/puzzle-match-background.png';
import { AssignedGameGate } from '@/src/features/session-flow';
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
  const startPractice = () => {
    router.push(PUZZLE_MATCH_PRACTICE_ROUTE);
  };

  if (puzzleMatchState.phase === 'intro') {
    return (
      <GameIntroLayout
        activeGameId="puzzle-match"
        areaId="problem-solving"
        backgroundImage={backgroundImage}
        frameless
      >
        <PuzzleMatchPlay {...puzzleMatchState} startPractice={startPractice} />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="puzzle-match"
      areaId="problem-solving"
      immersivePlayArea
      isAttentionMonitoringActive={
        puzzleMatchState.phase === 'play' &&
        !puzzleMatchState.isPaused &&
        !puzzleMatchState.isSessionComplete
      }
      isAreaComplete={puzzleMatchState.isSessionComplete}
      isPauseBackdropActive={puzzleMatchState.isPaused}
      onPausePress={puzzleMatchState.pauseGame}
      onResumePress={puzzleMatchState.resumeGame}
      questionTimer={puzzleMatchState.layoutTimer.question}
      remainingQuestionCount={puzzleMatchState.remainingQuestionCount}
      isPauseButtonDisabled={puzzleMatchState.isInteractionLocked}
      showPauseButton={
        puzzleMatchState.phase === 'play' &&
        !puzzleMatchState.isPaused &&
        !puzzleMatchState.isSessionComplete
      }
      showTimer={false}
      softenChrome
      stageBackground={
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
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
  );
}
