import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { VocabularyContextPlay } from './VocabularyContextPlay';
import { useVocabularyContextPlay } from '../model/useVocabularyContextPlay';

const VOCABULARY_CONTEXT_PRACTICE_ROUTE = '/games/language/vocabulary-context-practice' as Href;

export function VocabularyContextGameScreen() {
  return (
    <AssignedGameGate areaId="language" gameId="vocabulary-context">
      <VocabularyContextGameContent />
    </AssignedGameGate>
  );
}

function VocabularyContextGameContent() {
  const vocabularyState = useVocabularyContextPlay();
  const startPractice = useCallback(() => {
    router.push(VOCABULARY_CONTEXT_PRACTICE_ROUTE);
  }, []);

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
      showTimer={false}
      softenChrome={vocabularyState.phase !== 'intro'}
      totalTimer={vocabularyState.layoutTimer.total}
    >
      <VocabularyContextPlay {...vocabularyState} startPractice={startPractice} />
    </GameLayout>
  );
}

