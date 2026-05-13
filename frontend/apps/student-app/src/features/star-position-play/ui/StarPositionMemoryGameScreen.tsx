import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import { AssignedGameGate } from '@/src/features/session-flow';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { StarPositionMemoryPlay } from './StarPositionMemoryPlay';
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
  const startPractice = useCallback(() => {
    router.push(STAR_POSITION_PRACTICE_ROUTE);
  }, []);

  if (starPositionState.phase === 'intro') {
    return (
      <GameIntroLayout activeGameId="star-position" areaId="memory">
        <StarPositionMemoryPlay {...starPositionState} startPractice={startPractice} />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="star-position"
      areaId="memory"
      isAttentionMonitoringActive={!starPositionState.isPaused && !starPositionState.sessionEnded}
      isAreaComplete={starPositionState.sessionEnded}
      isPauseBackdropActive={starPositionState.isPaused}
      onPausePress={starPositionState.pauseGame}
      onResumePress={starPositionState.resumeGame}
      questionTimer={starPositionState.layoutTimer.question}
      remainingQuestionCount={starPositionState.remainingCount}
      skin="attention"
      showPauseButton={
        !starPositionState.isPaused &&
        !starPositionState.sessionEnded &&
        starPositionState.roundOutcome === null &&
        starPositionState.phase === 'recall'
      }
      showTimer={false}
      softenChrome
      totalTimer={starPositionState.layoutTimer.total}
    >
      <StarPositionMemoryPlay
        {...starPositionState}
        startPractice={startPractice}
      />
    </GameLayout>
  );
}
