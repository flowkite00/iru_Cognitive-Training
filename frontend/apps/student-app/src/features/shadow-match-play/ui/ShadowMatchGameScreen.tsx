import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import { AssignedGameGate } from '@/src/features/session-flow';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { ShadowMatchPlay } from './ShadowMatchPlay';
import { useShadowMatchPlay } from '../model/useShadowMatchPlay';

const SHADOW_MATCH_PRACTICE_ROUTE = '/games/attention/shadow-match-practice' as Href;

export function ShadowMatchGameScreen() {
  return (
    <AssignedGameGate areaId="attention" gameId="shadow-match">
      <ShadowMatchGameContent />
    </AssignedGameGate>
  );
}

function ShadowMatchGameContent() {
  const shadowMatchState = useShadowMatchPlay();
  const startPractice = useCallback(() => {
    router.push(
      `${SHADOW_MATCH_PRACTICE_ROUTE}?difficultyLevel=${shadowMatchState.introDifficultyLevel}` as Href,
    );
  }, [shadowMatchState.introDifficultyLevel]);

  if (shadowMatchState.phase === 'intro') {
    return (
      <GameIntroLayout activeGameId="shadow-match" areaId="attention">
        <ShadowMatchPlay {...shadowMatchState} startPractice={startPractice} />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="shadow-match"
      areaId="attention"
      guideTextOverride={shadowMatchState.currentLevel.guideText}
      isAttentionMonitoringActive={!shadowMatchState.isPaused && shadowMatchState.phase !== 'done'}
      isAreaComplete={shadowMatchState.phase === 'done'}
      isPauseBackdropActive={shadowMatchState.isPaused}
      onPausePress={shadowMatchState.pauseGame}
      onResumePress={shadowMatchState.resumeGame}
      questionTimer={shadowMatchState.layoutTimer.question}
      remainingQuestionCount={shadowMatchState.remainingCount}
      showPauseButton={
        !shadowMatchState.isPaused &&
        shadowMatchState.phase === 'playing' &&
        shadowMatchState.selectedOptionId === null
      }
      showTimer={false}
      softenChrome
      totalTimer={shadowMatchState.layoutTimer.total}
    >
      <ShadowMatchPlay {...shadowMatchState} startPractice={startPractice} />
    </GameLayout>
  );
}
