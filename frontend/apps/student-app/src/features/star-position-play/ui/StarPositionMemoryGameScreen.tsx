import { GameLayout } from '@/src/widgets/game-layout';

import { StarPositionMemoryPlay } from './StarPositionMemoryPlay';
import { useStarPositionMemoryPlay } from '../model/useStarPositionMemoryPlay';

export function StarPositionMemoryGameScreen() {
  const starPositionState = useStarPositionMemoryPlay();

  return (
    <GameLayout
      activeGameId="star-position"
      areaId="memory"
      isAreaComplete={starPositionState.sessionEnded}
    >
      <StarPositionMemoryPlay {...starPositionState} />
    </GameLayout>
  );
}
