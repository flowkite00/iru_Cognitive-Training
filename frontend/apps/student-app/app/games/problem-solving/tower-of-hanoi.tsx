import { GameLayout } from '@/src/widgets/game-layout';
import { TowerOfHanoiGame } from '@/src/widgets/tower-of-hanoi';

export default function TowerOfHanoiScreen() {
  return (
    <GameLayout activeGameId="tower-of-hanoi" areaId="problem-solving">
      <TowerOfHanoiGame />
    </GameLayout>
  );
}
