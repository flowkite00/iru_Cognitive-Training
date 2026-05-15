import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import backgroundImage from '@/assets/images/background2.png';
import shadowMatchBackgroundImage from '@/assets/images/shadow/shadow-match-background-ticket-office.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { ShadowMatchPlay } from './ShadowMatchPlay';
import { styles } from './ShadowMatchShared.styles';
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
    router.push(SHADOW_MATCH_PRACTICE_ROUTE);
  }, []);

  if (shadowMatchState.phase === 'intro') {
    return (
      <GameIntroLayout
        activeGameId="shadow-match"
        areaId="attention"
        backgroundImage={backgroundImage}
        frameless
      >
        <ShadowMatchPlay {...shadowMatchState} startPractice={startPractice} />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="shadow-match"
      areaId="attention"
      guideTextOverride={shadowMatchState.currentLevel.guideText}
      immersivePlayArea
      isAttentionMonitoringActive={!shadowMatchState.isPaused && shadowMatchState.phase !== 'done'}
      isAreaComplete={shadowMatchState.phase === 'done'}
      isPauseBackdropActive={shadowMatchState.isPaused}
      onPausePress={shadowMatchState.pauseGame}
      onResumePress={shadowMatchState.resumeGame}
      questionTimer={shadowMatchState.layoutTimer.question}
      remainingQuestionCount={shadowMatchState.remainingCount}
      isPauseButtonDisabled={shadowMatchState.selectedOptionId !== null}
      showPauseButton={
        !shadowMatchState.isPaused &&
        shadowMatchState.phase === 'playing'
      }
      showTimer={false}
      softenChrome
      stageBackground={
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          priority="high"
          source={shadowMatchBackgroundImage}
          style={styles.backgroundImage}
          transition={0}
        />
      }
      totalTimer={shadowMatchState.layoutTimer.total}
    >
      <ShadowMatchPlay {...shadowMatchState} startPractice={startPractice} />
    </GameLayout>
  );
}
