import { DigitSpanMemoryGame } from '@/src/widgets/digit-span-memory';
import { GameLayout } from '@/src/widgets/game-layout';

export default function DigitSpanScreen() {
  return (
    <GameLayout activeGameId="digit-span" areaId="memory">
      <DigitSpanMemoryGame />
    </GameLayout>
  );
}
