import { GameLayout } from '@/src/widgets/game-layout';

import { useGoNoGoPlay } from '../model/useGoNoGoPlay';
import { GoNoGoPlay } from './GoNoGoPlay';

export function GoNoGoGameScreen() {
  const goNoGoState = useGoNoGoPlay();

  return (
    <GameLayout
      activeGameId="go-no-go"
      areaId="attention"
      remainingQuestionCount={goNoGoState.remainingCount}
    >
      <GoNoGoPlay {...goNoGoState} />
    </GameLayout>
  );
}
