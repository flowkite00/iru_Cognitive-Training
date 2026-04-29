import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { PuzzleMatchPlay } from './PuzzleMatchPlay';
import { usePuzzleMatchPlay } from '../model/usePuzzleMatchPlay';

export function PuzzleMatchGameScreen() {
  return (
    <AssignedGameGate areaId="problem-solving" gameId="puzzle-match">
      <PuzzleMatchGameContent />
    </AssignedGameGate>
  );
}

function PuzzleMatchGameContent() {
  const puzzleMatchState = usePuzzleMatchPlay();

  return (
    <GameLayout
      activeGameId="puzzle-match"
      areaId="problem-solving"
      isAttentionMonitoringActive={
        puzzleMatchState.phase === 'play' && !puzzleMatchState.isSessionComplete
      }
      isAreaComplete={puzzleMatchState.isSessionComplete}
      questionTimer={puzzleMatchState.layoutTimer.question}
      remainingQuestionCount={puzzleMatchState.remainingQuestionCount}
      totalTimer={puzzleMatchState.layoutTimer.total}
    >
      <PuzzleMatchPlay {...puzzleMatchState} />
    </GameLayout>
  );
}
