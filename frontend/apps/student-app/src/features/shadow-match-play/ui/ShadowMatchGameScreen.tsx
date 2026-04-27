import { GameLayout } from '@/src/widgets/game-layout';

import { useShadowMatchPlay } from '../model/useShadowMatchPlay';
import { ShadowMatchPlay } from './ShadowMatchPlay';

export function ShadowMatchGameScreen() {
  const shadowMatchState = useShadowMatchPlay();

  return (
    <GameLayout
      activeGameId="shadow-match"
      areaId="attention"
      remainingQuestionCount={shadowMatchState.remainingCount}
    >
      <ShadowMatchPlay {...shadowMatchState} />
    </GameLayout>
  );
}
