import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useState } from 'react';

import backgroundImage from '@/assets/images/background2.png';
import skyImage from '@/assets/images/go-nogo/sky.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { GoNoGoPlay } from './GoNoGoPlay';
import { useGoNoGoPlay } from '../model/useGoNoGoPlay';

const GO_NO_GO_PRACTICE_ROUTE = '/games/attention/go-no-go-practice' as Href;
const GO_NO_GO_PLAY_GUIDE_TEXT = '늑대는 눌러요! 토끼는 기다려요!';

export function GoNoGoGameScreen() {
  return (
    <AssignedGameGate areaId="attention" gameId="go-no-go">
      <GoNoGoGameContent />
    </AssignedGameGate>
  );
}

function GoNoGoGameContent() {
  const goNoGoState = useGoNoGoPlay();
  const [isPlayBackgroundReady, setIsPlayBackgroundReady] = useState(false);
  const startPractice = useCallback(() => {
    router.push(GO_NO_GO_PRACTICE_ROUTE);
  }, []);
  const handlePlayBackgroundReady = useCallback(() => {
    setIsPlayBackgroundReady(true);
  }, []);

  if (goNoGoState.phase === 'intro') {
    return (
      <GameIntroLayout
        activeGameId="go-no-go"
        areaId="attention"
        backgroundImage={backgroundImage}
        frameless
      >
        <GoNoGoPlay {...goNoGoState} startPractice={startPractice} />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="go-no-go"
      areaId="attention"
      guideTextOverride={GO_NO_GO_PLAY_GUIDE_TEXT}
      isAttentionMonitoringActive={
        !goNoGoState.isPaused && goNoGoState.phase !== 'done'
      }
      isAreaComplete={goNoGoState.phase === 'done'}
      isPauseBackdropActive={goNoGoState.isPaused}
      isStageBackgroundReady={isPlayBackgroundReady}
      immersivePlayArea
      onPausePress={goNoGoState.pauseGame}
      pauseAccessibilityLabel="일시정지"
      questionTimer={goNoGoState.layoutTimer.question}
      remainingQuestionCount={goNoGoState.remainingCount}
      showTimer={false}
      showPauseButton={
        !goNoGoState.isPaused && goNoGoState.phase !== 'done'
      }
      softenChrome
      stageBackground={
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          onError={handlePlayBackgroundReady}
          onLoad={handlePlayBackgroundReady}
          priority="high"
          source={skyImage}
          style={{ height: '100%', width: '100%' }}
          transition={0}
        />
      }
      totalTimer={goNoGoState.layoutTimer.total}
    >
      <GoNoGoPlay {...goNoGoState} startPractice={startPractice} />
    </GameLayout>
  );
}
