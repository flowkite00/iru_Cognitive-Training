import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import backgroundImage from '@/assets/images/background2.png';
import soundTapBackgroundImage from '@/assets/images/sound-tap/sound-tap-background.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameStartOverlay, useGameStartGate } from '@/src/shared/audio';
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
      <GameIntroLayout
        activeGameId="sound-tap"
        areaId="attention"
        backgroundImage={backgroundImage}
        frameless
        stageOverlay={
          startGate.isStartGateActive ? (
            <GameStartOverlay
              backgroundSource={soundTapBackgroundImage}
              showStartCue={startGate.showStartCue}
            />
          ) : null
        }
      >
        <SoundTapPlay
          {...soundTapState}
          startGame={startGate.startGame}
          startPractice={startPractice}
        />
      </GameIntroLayout>
    );
  }

  if (!isPlayBackgroundReady) {
    return (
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
        {startGate.isStartGateActive ? (
          <GameStartOverlay
            backgroundSource={soundTapBackgroundImage}
            showStartCue={startGate.showStartCue}
          />
        ) : (
          <AssetLoadingOverlay />
        )}
      </View>
    );
  }

  return (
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
      stageOverlay={
        startGate.isStartGateActive ? (
          <GameStartOverlay
            backgroundSource={soundTapBackgroundImage}
            showStartCue={startGate.showStartCue}
          />
        ) : null
      }
      totalTimer={soundTapState.layoutTimer.total}
    >
      <SoundTapPlay {...soundTapState} startPractice={startPractice} />
    </GameLayout>
  );
}

