import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import { AssignedGameGate } from '@/src/features/session-flow';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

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
      questionTimer={soundTapState.layoutTimer.question}
      remainingQuestionCount={soundTapState.remainingCount}
      showTimer={false}
      softenChrome
      totalTimer={soundTapState.layoutTimer.total}
    >
      <SoundTapPlay {...soundTapState} startPractice={startPractice} />
    </GameLayout>
  );
}

