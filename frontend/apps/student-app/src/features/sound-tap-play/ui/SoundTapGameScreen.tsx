import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import backgroundImage from '@/assets/images/background2.png';
import soundTapBackgroundImage from '@/assets/images/sound-tap/sound-tap-background.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameStartOverlayHost, useGameStartGate } from '@/src/shared/audio';
import { AssetLoadingOverlay } from '@/src/shared/ui';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { SoundTapPlay } from './SoundTapPlay';
import { soundTapSharedStyles as styles } from './SoundTapShared.styles';
import { useSoundTapPlay } from '../model/useSoundTapPlay';

const SOUND_TAP_PRACTICE_ROUTE = '/games/attention/sound-tap-practice' as Href;

export function SoundTapGameScreen() {
  return (
    <AssignedGameGate areaId="attention" gameId="sound-tap">
      <SoundTapGameContent />
    </AssignedGameGate>
  );
}

function SoundTapGameContent() {
  const soundTapState = useSoundTapPlay();
  const [isPlayBackgroundReady, setIsPlayBackgroundReady] = useState(false);
  const startGate = useGameStartGate({
    isGameActive: soundTapState.phase !== 'intro' && soundTapState.phase !== 'done',
    isStageReady: isPlayBackgroundReady,
    pauseGame: soundTapState.pauseGame,
    resumeGame: soundTapState.resumeGame,
    startGame: () => soundTapState.startGame({ startPaused: true }),
  });
  const startPractice = useCallback(() => {
    router.push(SOUND_TAP_PRACTICE_ROUTE);
  }, []);
  const handlePlayBackgroundReady = useCallback(() => {
    setIsPlayBackgroundReady(true);
  }, []);

  if (soundTapState.phase === 'intro') {
    return (
      <GameStartOverlayHost
        backgroundSource={soundTapBackgroundImage}
        isActive={startGate.isStartGateActive}
        showStartCue={startGate.showStartCue}
      >
        <GameIntroLayout
          activeGameId="sound-tap"
          areaId="attention"
          backgroundImage={backgroundImage}
          frameless
        >
          <SoundTapPlay
            {...soundTapState}
            startGame={startGate.startGame}
            startPractice={startPractice}
          />
        </GameIntroLayout>
      </GameStartOverlayHost>
    );
  }

  if (!isPlayBackgroundReady) {
    return (
      <GameStartOverlayHost
        backgroundSource={soundTapBackgroundImage}
        isActive={startGate.isStartGateActive}
        showStartCue={startGate.showStartCue}
      >
        <View style={styles.playBackgroundLoadingScreen}>
          <Image
            cachePolicy="memory-disk"
            contentFit="cover"
            onError={handlePlayBackgroundReady}
            onLoad={handlePlayBackgroundReady}
            priority="high"
            source={soundTapBackgroundImage}
            style={styles.preloadBackgroundImage}
            transition={0}
          />
          {!startGate.isStartGateActive ? <AssetLoadingOverlay /> : null}
        </View>
      </GameStartOverlayHost>
    );
  }

  return (
    <GameStartOverlayHost
      backgroundSource={soundTapBackgroundImage}
      isActive={startGate.isStartGateActive}
      showStartCue={startGate.showStartCue}
    >
      <GameLayout
      activeGameId="sound-tap"
      areaId="attention"
      isAttentionMonitoringActive={
        !soundTapState.isPaused &&
        !startGate.isStartGateActive &&
        soundTapState.phase !== 'done'
      }
      isAreaComplete={soundTapState.phase === 'done'}
      isPauseBackdropActive={soundTapState.isPaused && !startGate.isStartGateActive}
      onGuidePress={soundTapState.skipGame}
      onPausePress={soundTapState.pauseGame}
      onResumePress={soundTapState.resumeGame}
      immersivePlayArea
      mainBgmPlaybackMode="game-play"
      pauseBackdropBackground={soundTapBackgroundImage}
      questionTimer={soundTapState.layoutTimer.question}
      remainingQuestionCount={soundTapState.remainingCount}
      showPauseButton={
        !startGate.isStartGateActive &&
        !soundTapState.isPaused &&
        soundTapState.phase !== 'done'
      }
      showTimer={false}
      softenChrome
      stageBackground={
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          onError={handlePlayBackgroundReady}
          onLoad={handlePlayBackgroundReady}
          priority="high"
          source={soundTapBackgroundImage}
          style={styles.backgroundImage}
          transition={0}
        />
      }
      totalTimer={soundTapState.layoutTimer.total}
      >
        <SoundTapPlay {...soundTapState} startPractice={startPractice} />
      </GameLayout>
    </GameStartOverlayHost>
  );
}

