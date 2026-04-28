import { GameLayout } from '@/src/widgets/game-layout';

import { VocabularyContextPlay } from './VocabularyContextPlay';
import { useVocabularyContextPlay } from '../model/useVocabularyContextPlay';

export function VocabularyContextGameScreen() {
  const vocabularyState = useVocabularyContextPlay();

  return (
    <GameLayout
      activeGameId="vocabulary-context"
      areaId="language"
      isAreaComplete={vocabularyState.phase === 'done'}
      remainingQuestionCount={vocabularyState.remainingCount}
    >
      <VocabularyContextPlay {...vocabularyState} />
    </GameLayout>
  );
}

