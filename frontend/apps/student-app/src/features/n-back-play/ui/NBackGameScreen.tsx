import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { NBackPlay } from './NBackPlay';
import { useNBackPlay } from '../model/useNBackPlay';

const N_BACK_PRACTICE_ROUTE = '/games/memory/n-back-practice' as Href;

function getNBackGuideText(backLevel: number) {
  if (backLevel === 1) {
    return '한 칸 전과 같으면 눌러요!';
  }

  if (backLevel === 2) {
    return '두 칸 전과 같으면 눌러요!';
  }

  return `${backLevel}칸 전과 같으면 눌러요!`;
}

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
      guideTextOverride={
        nBackState.phase === 'intro' ? undefined : getNBackGuideText(nBackState.currentBackLevel)
      }
      isAttentionMonitoringActive={
        nBackState.phase !== 'intro' && nBackState.phase !== 'finished'
      }
      isAreaComplete={nBackState.isSessionComplete}
      questionTimer={nBackState.layoutTimer.question}
      remainingQuestionCount={nBackState.remainingQuestionCount}
      skin="attention"
      showTimer={false}
      softenChrome={nBackState.phase !== 'intro'}
      totalTimer={nBackState.layoutTimer.total}
    >
      <NBackPlay {...nBackState} startPractice={startPractice} />
    </GameLayout>
  );
}
