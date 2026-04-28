import { GameLayout } from '@/src/widgets/game-layout';

import { InferenceSpeakingPlay } from './InferenceSpeakingPlay';
import { useInferenceSpeakingPlay } from '../model/useInferenceSpeakingPlay';

export function InferenceSpeakingGameScreen() {
  const inferenceState = useInferenceSpeakingPlay();

  return (
    <GameLayout
      activeGameId="inference-speaking"
      areaId="language"
      isAreaComplete={inferenceState.phase === 'done'}
      remainingQuestionCount={inferenceState.remainingCount}
    >
      <InferenceSpeakingPlay {...inferenceState} />
    </GameLayout>
  );
}

