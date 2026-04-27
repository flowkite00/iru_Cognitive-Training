import { GameLayout } from '@/src/widgets/game-layout';

import { useInferenceSpeakingPlay } from '../model/useInferenceSpeakingPlay';
import { InferenceSpeakingPlay } from './InferenceSpeakingPlay';

export function InferenceSpeakingGameScreen() {
  const inferenceState = useInferenceSpeakingPlay();

  return (
    <GameLayout
      activeGameId="inference-speaking"
      areaId="language"
      remainingQuestionCount={inferenceState.remainingCount}
    >
      <InferenceSpeakingPlay {...inferenceState} />
    </GameLayout>
  );
}

