import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import backgroundImage from '@/assets/images/background2.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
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

  if (digitSpanState.stage === 'intro') {
    return (
      <GameIntroLayout
        activeGameId="digit-span"
        areaId="memory"
        backgroundImage={backgroundImage}
        frameless
      >
        <DigitSpanMemoryPlay {...digitSpanState} startPractice={startPractice} />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="digit-span"
      areaId="memory"
      isAttentionMonitoringActive={!digitSpanState.isPaused && digitSpanState.stage !== 'finished'}
      isAreaComplete={digitSpanState.stage === 'finished'}
      isPauseBackdropActive={digitSpanState.isPaused}
      onPausePress={digitSpanState.pauseGame}
      onResumePress={digitSpanState.resumeGame}
      questionTimer={digitSpanState.layoutTimer.question}
      remainingQuestionCount={digitSpanState.remainingCount}
      isPauseButtonDisabled={
        !digitSpanState.isInputReady || digitSpanState.outcome !== null
      }
      showPauseButton={
        !digitSpanState.isPaused &&
        digitSpanState.stage === 'playing'
      }
      showTimer={false}
      softenChrome
      totalTimer={digitSpanState.layoutTimer.total}
    >
      <DigitSpanMemoryPlay {...digitSpanState} startPractice={startPractice} />
    </GameLayout>
  );
}
