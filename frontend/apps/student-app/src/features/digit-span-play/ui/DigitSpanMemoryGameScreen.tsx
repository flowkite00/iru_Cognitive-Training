import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import { AssignedGameGate } from '@/src/features/session-flow';
import { GameLayout } from '@/src/widgets/game-layout';

import { DigitSpanMemoryPlay } from './DigitSpanMemoryPlay';
import { useDigitSpanMemoryPlay } from '../model/useDigitSpanMemoryPlay';

const DIGIT_SPAN_PRACTICE_ROUTE = '/games/memory/digit-span-practice' as Href;

export function DigitSpanMemoryGameScreen() {
  return (
    <AssignedGameGate areaId="memory" gameId="digit-span">
      <DigitSpanMemoryGameContent />
    </AssignedGameGate>
  );
}

function DigitSpanMemoryGameContent() {
  const digitSpanState = useDigitSpanMemoryPlay();
  const startPractice = useCallback(() => {
    router.push(DIGIT_SPAN_PRACTICE_ROUTE);
  }, []);

  return (
    <GameLayout
      activeGameId="digit-span"
      areaId="memory"
      isAttentionMonitoringActive={
        digitSpanState.stage !== 'intro' && digitSpanState.stage !== 'finished'
      }
      isAreaComplete={digitSpanState.stage === 'finished'}
      questionTimer={digitSpanState.layoutTimer.question}
      remainingQuestionCount={digitSpanState.remainingCount}
      showTimer={false}
      softenChrome={digitSpanState.stage !== 'intro'}
      totalTimer={digitSpanState.layoutTimer.total}
    >
      <DigitSpanMemoryPlay {...digitSpanState} startPractice={startPractice} />
    </GameLayout>
  );
}
