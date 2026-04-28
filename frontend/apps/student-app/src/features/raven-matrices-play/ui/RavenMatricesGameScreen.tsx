import { GameLayout } from '@/src/widgets/game-layout';

import { RavenMatricesPlay } from './RavenMatricesPlay';
import { useRavenMatricesPlay } from '../model/useRavenMatricesPlay';

export function RavenMatricesGameScreen() {
  const ravenMatricesState = useRavenMatricesPlay();

  return (
    <GameLayout
      activeGameId="raven-matrices"
      areaId="problem-solving"
      isAreaComplete={ravenMatricesState.isSessionComplete}
      remainingQuestionCount={ravenMatricesState.remainingQuestionCount}
    >
      <RavenMatricesPlay {...ravenMatricesState} />
    </GameLayout>
  );
}
