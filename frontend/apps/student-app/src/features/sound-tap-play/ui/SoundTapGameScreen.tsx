import { GameLayout } from '@/src/widgets/game-layout';

import { useSoundTapPlay } from '../model/useSoundTapPlay';
import { SoundTapPlay } from './SoundTapPlay';

export function SoundTapGameScreen() {
  const soundTapState = useSoundTapPlay();

  return (
    <GameLayout
      activeGameId="sound-tap"
      areaId="attention"
      remainingQuestionCount={soundTapState.remainingCount}
    >
      <SoundTapPlay {...soundTapState} />
    </GameLayout>
  );
}

