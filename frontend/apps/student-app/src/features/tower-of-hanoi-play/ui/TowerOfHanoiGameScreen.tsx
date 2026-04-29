import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { TowerOfHanoiPlay } from './TowerOfHanoiPlay';
import { useTowerOfHanoiPlay } from '../model/useTowerOfHanoiPlay';

export function TowerOfHanoiGameScreen() {
  return (
    <AssignedGameGate areaId="problem-solving" gameId="tower-of-hanoi">
      <TowerOfHanoiGameContent />
    </AssignedGameGate>
  );
}

function TowerOfHanoiGameContent() {
  const hanoiState = useTowerOfHanoiPlay();

  return (
    <GameLayout
      activeGameId="tower-of-hanoi"
      areaId="problem-solving"
      isAttentionMonitoringActive={hanoiState.phase === 'playing'}
      isAreaComplete={hanoiState.phase === 'cleared' || hanoiState.phase === 'timed-out'}
      questionTimer={hanoiState.layoutTimer.question}
      remainingQuestionCount={hanoiState.remainingCount}
      totalTimer={hanoiState.layoutTimer.total}
    >
      <TowerOfHanoiPlay {...hanoiState} />
    </GameLayout>
  );
}
