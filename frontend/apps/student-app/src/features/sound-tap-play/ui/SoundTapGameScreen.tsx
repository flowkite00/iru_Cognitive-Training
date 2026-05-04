import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { SoundTapPlay } from './SoundTapPlay';
import { useSoundTapPlay } from '../model/useSoundTapPlay';

export function SoundTapGameScreen() {
  return (
    <AssignedGameGate areaId="attention" gameId="sound-tap">
      <SoundTapGameContent />
    </AssignedGameGate>
  );
}

function SoundTapGameContent() {
  const soundTapState = useSoundTapPlay();

  return (
    <GameLayout
      activeGameId="sound-tap"
      areaId="attention"
      attentionDifficultyLevel={soundTapState.currentTrial?.difficultyLevel ?? null}
      isAttentionMonitoringActive={
        soundTapState.phase !== 'intro' && soundTapState.phase !== 'done'
      }
      isAreaComplete={soundTapState.phase === 'done'}
      questionTimer={soundTapState.layoutTimer.question}
      remainingQuestionCount={soundTapState.remainingCount}
      totalTimer={soundTapState.layoutTimer.total}
    >
      <SoundTapPlay {...soundTapState} />
    </GameLayout>
  );
}

