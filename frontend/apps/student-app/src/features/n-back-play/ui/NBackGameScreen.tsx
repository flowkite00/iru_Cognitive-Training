import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { NBackPlay } from './NBackPlay';
import { useNBackPlay } from '../model/useNBackPlay';

const N_BACK_PRACTICE_ROUTE = '/games/memory/n-back-practice' as Href;

export function NBackGameScreen() {
  return (
    <AssignedGameGate areaId="memory" gameId="n-back">
      <NBackGameContent />
    </AssignedGameGate>
  );
}

function NBackGameContent() {
  const nBackState = useNBackPlay();
  const startPractice = useCallback(() => {
    router.push(N_BACK_PRACTICE_ROUTE);
  }, []);

  return (
    <GameLayout
      activeGameId="n-back"
      areaId="memory"
      isAttentionMonitoringActive={
        nBackState.phase !== 'intro' && nBackState.phase !== 'finished'
      }
      isAreaComplete={nBackState.isSessionComplete}
      questionTimer={nBackState.layoutTimer.question}
      remainingQuestionCount={nBackState.remainingQuestionCount}
      skin="attention"
      totalTimer={nBackState.layoutTimer.total}
    >
      <NBackPlay {...nBackState} startPractice={startPractice} />
    </GameLayout>
  );
}
