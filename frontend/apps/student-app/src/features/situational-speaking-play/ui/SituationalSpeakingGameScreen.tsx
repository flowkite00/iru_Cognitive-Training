import { GameLayout } from '@/src/widgets/game-layout';

import { SituationalSpeakingPlay } from './SituationalSpeakingPlay';
import { useSituationalSpeakingPlay } from '../model/useSituationalSpeakingPlay';

export function SituationalSpeakingGameScreen() {
  const situationalSpeakingState = useSituationalSpeakingPlay();

  return (
    <GameLayout
      activeGameId="situational-speaking"
      areaId="language"
      isAreaComplete={situationalSpeakingState.sessionEnded}
    >
      <SituationalSpeakingPlay {...situationalSpeakingState} />
    </GameLayout>
  );
}
