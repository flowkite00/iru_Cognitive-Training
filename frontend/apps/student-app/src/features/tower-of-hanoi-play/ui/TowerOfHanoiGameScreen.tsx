import { GameLayout } from '@/src/widgets/game-layout';

import { TowerOfHanoiPlay } from './TowerOfHanoiPlay';
import { useTowerOfHanoiPlay } from '../model/useTowerOfHanoiPlay';

export function TowerOfHanoiGameScreen() {
  const hanoiState = useTowerOfHanoiPlay();

  return (
    <GameLayout
      activeGameId="tower-of-hanoi"
      areaId="problem-solving"
      isAreaComplete={hanoiState.phase === 'cleared'}
    >
      <TowerOfHanoiPlay {...hanoiState} />
    </GameLayout>
  );
}
