import { GameLayout } from '@/src/widgets/game-layout';
import { StarPositionMemoryGame } from '@/src/widgets/star-position-memory';

export default function StarPositionScreen() {
  return (
    <GameLayout activeGameId="star-position" areaId="memory">
      <StarPositionMemoryGame />
    </GameLayout>
  );
}
