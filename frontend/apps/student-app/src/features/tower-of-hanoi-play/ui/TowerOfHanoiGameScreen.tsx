import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import backgroundImage from '@/assets/images/background2.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { TowerOfHanoiPlay } from './TowerOfHanoiPlay';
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
  const hanoiState = useTowerOfHanoiPlay();
  const startPractice = useCallback(() => {
    router.push(TOWER_OF_HANOI_PRACTICE_ROUTE);
  }, []);

  if (hanoiState.phase === 'intro') {
    return (
      <GameIntroLayout
        activeGameId="tower-of-hanoi"
        areaId="problem-solving"
        backgroundImage={backgroundImage}
        frameless
      >
        <TowerOfHanoiPlay {...hanoiState} startPractice={startPractice} />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="tower-of-hanoi"
      areaId="problem-solving"
      isAttentionMonitoringActive={!hanoiState.isPaused && hanoiState.phase === 'playing'}
      isAreaComplete={hanoiState.phase === 'cleared' || hanoiState.phase === 'timed-out'}
      isPauseBackdropActive={hanoiState.isPaused}
      onPausePress={hanoiState.pauseGame}
      onResumePress={hanoiState.resumeGame}
      questionTimer={hanoiState.layoutTimer.question}
      remainingQuestionCount={hanoiState.remainingCount}
      showPauseButton={!hanoiState.isPaused && hanoiState.phase === 'playing'}
      showTimer={false}
      softenChrome
      totalTimer={hanoiState.layoutTimer.total}
    >
      <TowerOfHanoiPlay {...hanoiState} startPractice={startPractice} />
    </GameLayout>
  );
}
