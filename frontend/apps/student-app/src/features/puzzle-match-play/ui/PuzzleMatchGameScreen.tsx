import { GameLayout } from '@/src/widgets/game-layout';

import { PuzzleMatchPlay } from './PuzzleMatchPlay';
import { usePuzzleMatchPlay } from '../model/usePuzzleMatchPlay';

export function PuzzleMatchGameScreen() {
  const puzzleMatchState = usePuzzleMatchPlay();

  return (
    <GameLayout
      activeGameId="puzzle-match"
      areaId="problem-solving"
      isAreaComplete={puzzleMatchState.isSessionComplete}
      remainingQuestionCount={puzzleMatchState.remainingQuestionCount}
    >
      <PuzzleMatchPlay {...puzzleMatchState} />
    </GameLayout>
  );
}
