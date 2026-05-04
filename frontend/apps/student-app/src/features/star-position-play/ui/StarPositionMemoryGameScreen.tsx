import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { StarPositionMemoryPlay } from './StarPositionMemoryPlay';
import { useStarPositionMemoryPlay } from '../model/useStarPositionMemoryPlay';

export function StarPositionMemoryGameScreen() {
  return (
    <AssignedGameGate areaId="memory" gameId="star-position">
      <StarPositionMemoryGameContent />
    </AssignedGameGate>
  );
}

function StarPositionMemoryGameContent() {
  const starPositionState = useStarPositionMemoryPlay();

  return (
    <GameLayout
      activeGameId="star-position"
      areaId="memory"
      attentionDifficultyLevel={starPositionState.round.difficultyLevel}
      isAttentionMonitoringActive={
        starPositionState.phase !== 'intro' && !starPositionState.sessionEnded
      }
      isAreaComplete={starPositionState.sessionEnded}
      questionTimer={starPositionState.layoutTimer.question}
      remainingQuestionCount={starPositionState.remainingCount}
      skin="attention"
      totalTimer={starPositionState.layoutTimer.total}
    >
      <StarPositionMemoryPlay {...starPositionState} />
    </GameLayout>
  );
}
