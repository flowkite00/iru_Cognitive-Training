import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import backgroundImage from '@/assets/images/background2.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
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

  if (vocabularyState.phase === 'intro') {
    return (
      <GameIntroLayout
        activeGameId="vocabulary-context"
        areaId="language"
        backgroundImage={backgroundImage}
        frameless
      >
        <VocabularyContextPlay {...vocabularyState} startPractice={startPractice} />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="vocabulary-context"
      areaId="language"
      isAttentionMonitoringActive={!vocabularyState.isPaused && vocabularyState.phase !== 'done'}
      isAreaComplete={vocabularyState.phase === 'done'}
      isPauseBackdropActive={vocabularyState.isPaused}
      onPausePress={vocabularyState.pauseGame}
      onResumePress={vocabularyState.resumeGame}
      questionTimer={vocabularyState.layoutTimer.question}
      remainingQuestionCount={vocabularyState.remainingCount}
      showPauseButton={
        !vocabularyState.isPaused &&
        vocabularyState.phase !== 'done'
      }
      showTimer={false}
      softenChrome
      totalTimer={vocabularyState.layoutTimer.total}
    >
      <VocabularyContextPlay {...vocabularyState} startPractice={startPractice} />
    </GameLayout>
  );
}

