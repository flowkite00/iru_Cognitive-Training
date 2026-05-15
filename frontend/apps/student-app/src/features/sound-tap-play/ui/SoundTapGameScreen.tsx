import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import backgroundImage from '@/assets/images/background2.png';
import soundTapBackgroundImage from '@/assets/images/sound-tap/sound-tap-background.png';
import { AssignedGameGate } from '@/src/features/session-flow';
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
      >
        <SoundTapPlay {...soundTapState} startPractice={startPractice} />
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
        <AssetLoadingOverlay />
      </View>
    );
  }

  return (
    <GameLayout
      activeGameId="sound-tap"
      areaId="attention"
      isAttentionMonitoringActive={!soundTapState.isPaused && soundTapState.phase !== 'done'}
      isAreaComplete={soundTapState.phase === 'done'}
      isPauseBackdropActive={soundTapState.isPaused}
      onPausePress={soundTapState.pauseGame}
      onResumePress={soundTapState.resumeGame}
      immersivePlayArea
      questionTimer={soundTapState.layoutTimer.question}
      remainingQuestionCount={soundTapState.remainingCount}
      showPauseButton={
        !soundTapState.isPaused &&
        soundTapState.phase !== 'done' &&
        soundTapState.phase !== 'transition'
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
  );
}

