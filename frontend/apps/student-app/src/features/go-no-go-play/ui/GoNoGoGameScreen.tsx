import { GameLayout } from '@/src/widgets/game-layout';

import { GoNoGoPlay } from './GoNoGoPlay';
import { useGoNoGoPlay } from '../model/useGoNoGoPlay';

export function GoNoGoGameScreen() {
  const goNoGoState = useGoNoGoPlay();

  return (
    <GameLayout
      activeGameId="go-no-go"
      areaId="attention"
      isAreaComplete={goNoGoState.phase === 'done'}
      remainingQuestionCount={goNoGoState.remainingCount}
    >
      <GoNoGoPlay {...goNoGoState} />
    </GameLayout>
  );
}
