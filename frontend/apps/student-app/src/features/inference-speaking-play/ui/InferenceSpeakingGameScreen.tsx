import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import { AssignedGameGate } from '@/src/features/session-flow';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { InferenceSpeakingPlay } from './InferenceSpeakingPlay';
import { useInferenceSpeakingPlay } from '../model/useInferenceSpeakingPlay';

const INFERENCE_SPEAKING_PRACTICE_ROUTE = '/games/language/inference-speaking-practice' as Href;

export function InferenceSpeakingGameScreen() {
  return (
    <AssignedGameGate areaId="language" gameId="inference-speaking">
      <InferenceSpeakingGameContent />
    </AssignedGameGate>
  );
}

function InferenceSpeakingGameContent() {
  const inferenceState = useInferenceSpeakingPlay();
  const startPractice = useCallback(() => {
    router.push(INFERENCE_SPEAKING_PRACTICE_ROUTE);
  }, []);

  if (inferenceState.phase === 'intro') {
    return (
      <GameIntroLayout activeGameId="inference-speaking" areaId="language">
        <InferenceSpeakingPlay {...inferenceState} startPractice={startPractice} />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="inference-speaking"
      areaId="language"
      isAttentionMonitoringActive={inferenceState.phase !== 'done'}
      isAreaComplete={inferenceState.phase === 'done'}
      questionTimer={inferenceState.layoutTimer.question}
      remainingQuestionCount={inferenceState.remainingCount}
      showTimer={false}
      softenChrome
      totalTimer={inferenceState.layoutTimer.total}
    >
      <InferenceSpeakingPlay {...inferenceState} startPractice={startPractice} />
    </GameLayout>
  );
}

