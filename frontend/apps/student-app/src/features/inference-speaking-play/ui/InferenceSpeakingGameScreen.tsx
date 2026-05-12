import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import { AssignedGameGate } from '@/src/features/session-flow';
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

  return (
    <GameLayout
      activeGameId="inference-speaking"
      areaId="language"
      isAttentionMonitoringActive={
        inferenceState.phase !== 'intro' && inferenceState.phase !== 'done'
      }
      isAreaComplete={inferenceState.phase === 'done'}
      questionTimer={inferenceState.layoutTimer.question}
      remainingQuestionCount={inferenceState.remainingCount}
      showTimer={false}
      softenChrome={inferenceState.phase !== 'intro'}
      totalTimer={inferenceState.layoutTimer.total}
    >
      <InferenceSpeakingPlay {...inferenceState} startPractice={startPractice} />
    </GameLayout>
  );
}

