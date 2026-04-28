import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { VocabularyContextPlay } from './VocabularyContextPlay';
import { useVocabularyContextPlay } from '../model/useVocabularyContextPlay';

export function VocabularyContextGameScreen() {
  return (
    <AssignedGameGate areaId="language" gameId="vocabulary-context">
      <VocabularyContextGameContent />
    </AssignedGameGate>
  );
}

function VocabularyContextGameContent() {
  const vocabularyState = useVocabularyContextPlay();

  return (
    <GameLayout
      activeGameId="vocabulary-context"
      areaId="language"
      isAttentionMonitoringActive={
        vocabularyState.phase !== 'intro' && vocabularyState.phase !== 'done'
      }
      isAreaComplete={vocabularyState.phase === 'done'}
      questionTimer={vocabularyState.layoutTimer.question}
      remainingQuestionCount={vocabularyState.remainingCount}
      totalTimer={vocabularyState.layoutTimer.total}
    >
      <VocabularyContextPlay {...vocabularyState} />
    </GameLayout>
  );
}

