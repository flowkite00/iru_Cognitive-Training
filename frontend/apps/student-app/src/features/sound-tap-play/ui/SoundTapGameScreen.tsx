import { GameLayout } from '@/src/widgets/game-layout';

import { SoundTapPlay } from './SoundTapPlay';
import { useSoundTapPlay } from '../model/useSoundTapPlay';

export function SoundTapGameScreen() {
  const soundTapState = useSoundTapPlay();

  return (
    <GameLayout
      activeGameId="sound-tap"
      areaId="attention"
      isAreaComplete={soundTapState.phase === 'done'}
      remainingQuestionCount={soundTapState.remainingCount}
    >
      <SoundTapPlay {...soundTapState} />
    </GameLayout>
  );
}

