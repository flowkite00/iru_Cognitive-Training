import { GameLayout } from '@/src/widgets/game-layout';

import { NBackPlay } from './NBackPlay';
import { useNBackPlay } from '../model/useNBackPlay';

export function NBackGameScreen() {
  const nBackState = useNBackPlay();

  return (
    <GameLayout
      activeGameId="n-back"
      areaId="memory"
      isAreaComplete={nBackState.isSessionComplete}
      remainingQuestionCount={nBackState.remainingQuestionCount}
    >
      <NBackPlay {...nBackState} />
    </GameLayout>
  );
}
