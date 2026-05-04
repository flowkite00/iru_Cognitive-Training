import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { DigitSpanMemoryPlay } from './DigitSpanMemoryPlay';
import { useDigitSpanMemoryPlay } from '../model/useDigitSpanMemoryPlay';

export function DigitSpanMemoryGameScreen() {
  return (
    <AssignedGameGate areaId="memory" gameId="digit-span">
      <DigitSpanMemoryGameContent />
    </AssignedGameGate>
  );
}

function DigitSpanMemoryGameContent() {
  const digitSpanState = useDigitSpanMemoryPlay();

  return (
    <GameLayout
      activeGameId="digit-span"
      areaId="memory"
      attentionDifficultyLevel={digitSpanState.currentProblem.difficultyLevel}
      isAttentionMonitoringActive={
        digitSpanState.stage !== 'intro' && digitSpanState.stage !== 'finished'
      }
      isAreaComplete={digitSpanState.stage === 'finished'}
      questionTimer={digitSpanState.layoutTimer.question}
      remainingQuestionCount={digitSpanState.remainingCount}
      totalTimer={digitSpanState.layoutTimer.total}
    >
      <DigitSpanMemoryPlay {...digitSpanState} />
    </GameLayout>
  );
}
