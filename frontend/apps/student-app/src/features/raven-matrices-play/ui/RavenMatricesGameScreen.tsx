import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { RavenMatricesPlay } from './RavenMatricesPlay';
import { useRavenMatricesPlay } from '../model/useRavenMatricesPlay';

export function RavenMatricesGameScreen() {
  return (
    <AssignedGameGate areaId="problem-solving" gameId="raven-matrices">
      <RavenMatricesGameContent />
    </AssignedGameGate>
  );
}

function RavenMatricesGameContent() {
  const ravenMatricesState = useRavenMatricesPlay();

  return (
    <GameLayout
      activeGameId="raven-matrices"
      areaId="problem-solving"
      isAttentionMonitoringActive={
        ravenMatricesState.phase === 'play' && !ravenMatricesState.isSessionComplete
      }
      isAreaComplete={ravenMatricesState.isSessionComplete}
      questionTimer={ravenMatricesState.layoutTimer.question}
      remainingQuestionCount={ravenMatricesState.remainingQuestionCount}
      totalTimer={ravenMatricesState.layoutTimer.total}
    >
      <RavenMatricesPlay {...ravenMatricesState} />
    </GameLayout>
  );
}
