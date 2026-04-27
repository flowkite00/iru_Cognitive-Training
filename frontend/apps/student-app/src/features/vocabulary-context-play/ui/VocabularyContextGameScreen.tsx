import { GameLayout } from '@/src/widgets/game-layout';

import { useVocabularyContextPlay } from '../model/useVocabularyContextPlay';
import { VocabularyContextPlay } from './VocabularyContextPlay';

export function VocabularyContextGameScreen() {
  const vocabularyState = useVocabularyContextPlay();

  return (
    <GameLayout
      activeGameId="vocabulary-context"
      areaId="language"
      remainingQuestionCount={vocabularyState.remainingCount}
    >
      <VocabularyContextPlay {...vocabularyState} />
    </GameLayout>
  );
}

