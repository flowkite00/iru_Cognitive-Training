import { router } from 'expo-router';
import type { Href } from 'expo-router';

import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { PuzzleMatchPlay } from './PuzzleMatchPlay';
import { usePuzzleMatchPlay } from '../model/usePuzzleMatchPlay';

const PUZZLE_MATCH_PRACTICE_ROUTE = '/games/problem-solving/puzzle-match-practice' as Href;

export function PuzzleMatchGameScreen() {
  return (
    <AssignedGameGate areaId="problem-solving" gameId="puzzle-match">
      <PuzzleMatchGameContent />
    </AssignedGameGate>
  );
}

function PuzzleMatchGameContent() {
  const puzzleMatchState = usePuzzleMatchPlay();
  const startPractice = () => {
    router.push(PUZZLE_MATCH_PRACTICE_ROUTE);
  };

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
      showTimer={false}
      softenChrome={puzzleMatchState.phase !== 'intro'}
      totalTimer={puzzleMatchState.layoutTimer.total}
    >
      <PuzzleMatchPlay
        {...puzzleMatchState}
        startPractice={startPractice}
      />
    </GameLayout>
  );
}
