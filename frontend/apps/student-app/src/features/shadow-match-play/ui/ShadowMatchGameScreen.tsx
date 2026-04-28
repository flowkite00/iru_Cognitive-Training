import { GameLayout } from '@/src/widgets/game-layout';

import { ShadowMatchPlay } from './ShadowMatchPlay';
import { useShadowMatchPlay } from '../model/useShadowMatchPlay';

export function ShadowMatchGameScreen() {
  const shadowMatchState = useShadowMatchPlay();

  return (
    <GameLayout
      activeGameId="shadow-match"
      areaId="attention"
      isAreaComplete={shadowMatchState.phase === 'done'}
      remainingQuestionCount={shadowMatchState.remainingCount}
    >
      <ShadowMatchPlay {...shadowMatchState} />
    </GameLayout>
  );
}
