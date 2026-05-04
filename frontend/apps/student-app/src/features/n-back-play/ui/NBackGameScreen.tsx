import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { NBackPlay } from './NBackPlay';
import { useNBackPlay } from '../model/useNBackPlay';

export function NBackGameScreen() {
  return (
    <AssignedGameGate areaId="memory" gameId="n-back">
      <NBackGameContent />
    </AssignedGameGate>
  );
}

function NBackGameContent() {
  const nBackState = useNBackPlay();

  return (
    <GameLayout
      activeGameId="n-back"
      areaId="memory"
      attentionDifficultyLevel={nBackState.currentDifficultyLevel}
      isAttentionMonitoringActive={
        nBackState.phase !== 'intro' && nBackState.phase !== 'finished'
      }
      isAreaComplete={nBackState.isSessionComplete}
      questionTimer={nBackState.layoutTimer.question}
      remainingQuestionCount={nBackState.remainingQuestionCount}
      skin="attention"
      totalTimer={nBackState.layoutTimer.total}
    >
      <NBackPlay {...nBackState} />
    </GameLayout>
  );
}
