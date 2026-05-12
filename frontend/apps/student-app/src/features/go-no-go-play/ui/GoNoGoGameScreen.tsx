import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { GoNoGoPlay } from './GoNoGoPlay';
import { useGoNoGoPlay } from '../model/useGoNoGoPlay';

const GO_NO_GO_PRACTICE_ROUTE = '/games/attention/go-no-go-practice' as Href;

export function GoNoGoGameScreen() {
  return (
    <AssignedGameGate areaId="attention" gameId="go-no-go">
      <GoNoGoGameContent />
    </AssignedGameGate>
  );
}

function GoNoGoGameContent() {
  const goNoGoState = useGoNoGoPlay();
  const startPractice = useCallback(() => {
    router.push(GO_NO_GO_PRACTICE_ROUTE);
  }, []);

  return (
    <GameLayout
      activeGameId="go-no-go"
      areaId="attention"
      isAttentionMonitoringActive={
        !goNoGoState.isPaused && goNoGoState.phase !== 'intro' && goNoGoState.phase !== 'done'
      }
      isAreaComplete={goNoGoState.phase === 'done'}
      onPausePress={goNoGoState.pauseGame}
      pauseAccessibilityLabel="일시정지"
      questionTimer={goNoGoState.layoutTimer.question}
      remainingQuestionCount={goNoGoState.remainingCount}
      showTimer={false}
      showPauseButton={
        !goNoGoState.isPaused && goNoGoState.phase !== 'intro' && goNoGoState.phase !== 'done'
      }
      totalTimer={goNoGoState.layoutTimer.total}
    >
      <GoNoGoPlay {...goNoGoState} startPractice={startPractice} />
    </GameLayout>
  );
}
