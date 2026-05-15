import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useState } from 'react';

import backgroundImage from '@/assets/images/background2.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { NBackPlay } from './NBackPlay';
import { useNBackPlay } from '../model/useNBackPlay';

const N_BACK_PRACTICE_ROUTE = '/games/memory/n-back-practice' as Href;

function getNBackGuideText(backLevel: number) {
  if (backLevel === 1) {
    return '한 칸 전과 같으면 눌러요!';
  }

  if (backLevel === 2) {
    return '두 칸 전과 같으면 눌러요!';
  }

  return `${backLevel}칸 전과 같으면 눌러요!`;
}

export function NBackGameScreen() {
  return (
    <AssignedGameGate areaId="memory" gameId="n-back">
      <NBackGameContent />
    </AssignedGameGate>
  );
}

function NBackGameContent() {
  const nBackState = useNBackPlay();
  const [isPlayBackgroundReady, setIsPlayBackgroundReady] = useState(false);
  const startPractice = useCallback(() => {
    router.push(N_BACK_PRACTICE_ROUTE);
  }, []);
  const handlePlayBackgroundReady = useCallback(() => {
    setIsPlayBackgroundReady(true);
  }, []);

  if (nBackState.phase === 'intro') {
    return (
      <GameIntroLayout
        activeGameId="n-back"
        areaId="memory"
        backgroundImage={backgroundImage}
        frameless
      >
        <NBackPlay {...nBackState} startPractice={startPractice} />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="n-back"
      areaId="memory"
      guideTextOverride={getNBackGuideText(nBackState.currentBackLevel)}
      immersivePlayArea
      isAttentionMonitoringActive={
        !nBackState.isPaused && nBackState.phase !== 'finished'
      }
      isAreaComplete={nBackState.isSessionComplete}
      isPauseBackdropActive={nBackState.isPaused}
      isStageBackgroundReady={isPlayBackgroundReady}
      onPausePress={nBackState.pauseGame}
      onResumePress={nBackState.resumeGame}
      pauseAccessibilityLabel="n-back pause game"
      questionTimer={nBackState.layoutTimer.question}
      remainingQuestionCount={nBackState.remainingQuestionCount}
      showPauseButton={
        !nBackState.isPaused && nBackState.phase !== 'finished'
      }
      skin="attention"
      showTimer={false}
      softenChrome
      stageBackground={
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          onError={handlePlayBackgroundReady}
          onLoad={handlePlayBackgroundReady}
          priority="high"
          source={nBackState.backgroundImage}
          style={{
            height: '110%',
            transform: [{ translateY: -70 }],
            width: '100%',
          }}
          transition={0}
        />
      }
      totalTimer={nBackState.layoutTimer.total}
    >
      <NBackPlay {...nBackState} startPractice={startPractice} />
    </GameLayout>
  );
}
