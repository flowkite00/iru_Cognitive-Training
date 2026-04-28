import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { ShadowMatchPlay } from './ShadowMatchPlay';
import { useShadowMatchPlay } from '../model/useShadowMatchPlay';

export function ShadowMatchGameScreen() {
  return (
    <AssignedGameGate areaId="attention" gameId="shadow-match">
      <ShadowMatchGameContent />
    </AssignedGameGate>
  );
}

function ShadowMatchGameContent() {
  const shadowMatchState = useShadowMatchPlay();

  return (
    <GameLayout
      activeGameId="shadow-match"
      areaId="attention"
      isAttentionMonitoringActive={
        shadowMatchState.phase !== 'intro' && shadowMatchState.phase !== 'done'
      }
      isAreaComplete={shadowMatchState.phase === 'done'}
      questionTimer={shadowMatchState.layoutTimer.question}
      remainingQuestionCount={shadowMatchState.remainingCount}
      totalTimer={shadowMatchState.layoutTimer.total}
    >
      <ShadowMatchPlay {...shadowMatchState} />
    </GameLayout>
  );
}
