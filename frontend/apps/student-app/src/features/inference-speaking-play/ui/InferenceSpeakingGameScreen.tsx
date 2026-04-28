import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { InferenceSpeakingPlay } from './InferenceSpeakingPlay';
import { useInferenceSpeakingPlay } from '../model/useInferenceSpeakingPlay';

export function InferenceSpeakingGameScreen() {
  return (
    <AssignedGameGate areaId="language" gameId="inference-speaking">
      <InferenceSpeakingGameContent />
    </AssignedGameGate>
  );
}

function InferenceSpeakingGameContent() {
  const inferenceState = useInferenceSpeakingPlay();

  return (
    <GameLayout
      activeGameId="inference-speaking"
      areaId="language"
      isAttentionMonitoringActive={
        inferenceState.phase !== 'intro' && inferenceState.phase !== 'done'
      }
      isAreaComplete={inferenceState.phase === 'done'}
      questionTimer={inferenceState.layoutTimer.question}
      remainingQuestionCount={inferenceState.remainingCount}
      totalTimer={inferenceState.layoutTimer.total}
    >
      <InferenceSpeakingPlay {...inferenceState} />
    </GameLayout>
  );
}

