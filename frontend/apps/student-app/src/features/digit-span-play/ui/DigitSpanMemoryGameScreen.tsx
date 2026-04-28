import { GameLayout } from '@/src/widgets/game-layout';

import { DigitSpanMemoryPlay } from './DigitSpanMemoryPlay';
import { useDigitSpanMemoryPlay } from '../model/useDigitSpanMemoryPlay';

export function DigitSpanMemoryGameScreen() {
  const digitSpanState = useDigitSpanMemoryPlay();

  return (
    <GameLayout
      activeGameId="digit-span"
      areaId="memory"
      isAreaComplete={digitSpanState.stage === 'finished'}
    >
      <DigitSpanMemoryPlay {...digitSpanState} />
    </GameLayout>
  );
}
