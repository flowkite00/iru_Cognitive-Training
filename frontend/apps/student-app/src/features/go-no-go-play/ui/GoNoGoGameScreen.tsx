import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { GoNoGoPlay } from './GoNoGoPlay';
import { useGoNoGoPlay } from '../model/useGoNoGoPlay';

export function GoNoGoGameScreen() {
  return (
    <AssignedGameGate areaId="attention" gameId="go-no-go">
      <GoNoGoGameContent />
    </AssignedGameGate>
  );
}

function GoNoGoGameContent() {
  const goNoGoState = useGoNoGoPlay();

  return (
    <GameLayout
      activeGameId="go-no-go"
      areaId="attention"
      attentionDifficultyLevel={goNoGoState.currentTrial?.difficultyLevel ?? null}
      isAttentionMonitoringActive={
        goNoGoState.phase !== 'intro' && goNoGoState.phase !== 'done'
      }
      isAreaComplete={goNoGoState.phase === 'done'}
      questionTimer={goNoGoState.layoutTimer.question}
      remainingQuestionCount={goNoGoState.remainingCount}
      totalTimer={goNoGoState.layoutTimer.total}
    >
      <GoNoGoPlay {...goNoGoState} />
    </GameLayout>
  );
}
