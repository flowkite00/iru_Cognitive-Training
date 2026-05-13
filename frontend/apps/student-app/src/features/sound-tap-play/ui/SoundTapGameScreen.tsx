import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import soundTapBackgroundImage from '@/assets/images/sound-tap/sound-tap-background.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { soundTapSharedStyles as styles } from './SoundTapShared.styles';
import { SoundTapPlay } from './SoundTapPlay';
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
  const startPractice = useCallback(() => {
    router.push(SOUND_TAP_PRACTICE_ROUTE);
  }, []);

  if (soundTapState.phase === 'intro') {
    return (
      <GameIntroLayout activeGameId="sound-tap" areaId="attention">
        <SoundTapPlay {...soundTapState} startPractice={startPractice} />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="sound-tap"
      areaId="attention"
      isAttentionMonitoringActive={soundTapState.phase !== 'done'}
      isAreaComplete={soundTapState.phase === 'done'}
      immersivePlayArea
      questionTimer={soundTapState.layoutTimer.question}
      remainingQuestionCount={soundTapState.remainingCount}
      showTimer={false}
      softenChrome
      stageBackground={
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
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

