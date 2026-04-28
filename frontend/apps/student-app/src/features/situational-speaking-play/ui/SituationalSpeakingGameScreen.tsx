import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { SituationalSpeakingPlay } from './SituationalSpeakingPlay';
import { useSituationalSpeakingPlay } from '../model/useSituationalSpeakingPlay';

export function SituationalSpeakingGameScreen() {
  return (
    <AssignedGameGate areaId="language" gameId="situational-speaking">
      <SituationalSpeakingGameContent />
    </AssignedGameGate>
  );
}

function SituationalSpeakingGameContent() {
  const situationalSpeakingState = useSituationalSpeakingPlay();

  return (
    <GameLayout
      activeGameId="situational-speaking"
      areaId="language"
      isAttentionMonitoringActive={situationalSpeakingState.phase === 'playing'}
      isAreaComplete={situationalSpeakingState.sessionEnded}
      questionTimer={situationalSpeakingState.layoutTimer.question}
      remainingQuestionCount={situationalSpeakingState.remainingCount}
      totalTimer={situationalSpeakingState.layoutTimer.total}
    >
      <SituationalSpeakingPlay {...situationalSpeakingState} />
    </GameLayout>
  );
}
