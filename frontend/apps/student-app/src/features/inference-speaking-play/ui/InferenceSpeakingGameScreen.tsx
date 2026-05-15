import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback } from 'react';

import backgroundImage from '@/assets/images/background2.png';
import inferenceSpeakingBackgroundImage from '@/assets/images/inference-speaking/inference-speaking-background.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { InferenceSpeakingPlay } from './InferenceSpeakingPlay';
import { styles } from './InferenceSpeakingPlay.styles';
import { useInferenceSpeakingPlay } from '../model/useInferenceSpeakingPlay';

const INFERENCE_SPEAKING_PRACTICE_ROUTE = '/games/language/inference-speaking-practice' as Href;

export function InferenceSpeakingGameScreen() {
  return (
    <AssignedGameGate areaId="language" gameId="inference-speaking">
      <InferenceSpeakingGameContent />
    </AssignedGameGate>
  );
}

function InferenceSpeakingGameContent() {
  const inferenceState = useInferenceSpeakingPlay();
  const startPractice = useCallback(() => {
    router.push(INFERENCE_SPEAKING_PRACTICE_ROUTE);
  }, []);

  if (inferenceState.phase === 'intro') {
    return (
      <GameIntroLayout
        activeGameId="inference-speaking"
        areaId="language"
        backgroundImage={backgroundImage}
        frameless
      >
        <InferenceSpeakingPlay {...inferenceState} startPractice={startPractice} />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="inference-speaking"
      areaId="language"
      immersivePlayArea
      isAttentionMonitoringActive={!inferenceState.isPaused && inferenceState.phase !== 'done'}
      isAreaComplete={inferenceState.phase === 'done'}
      isPauseBackdropActive={inferenceState.isPaused}
      onPausePress={inferenceState.pauseGame}
      onResumePress={inferenceState.resumeGame}
      questionTimer={inferenceState.layoutTimer.question}
      remainingQuestionCount={inferenceState.remainingCount}
      showPauseButton={
        !inferenceState.isPaused &&
        inferenceState.phase !== 'done'
      }
      showTimer={false}
      softenChrome
      stageBackground={
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          contentPosition="left center"
          priority="high"
          source={inferenceSpeakingBackgroundImage}
          style={styles.backgroundImage}
          transition={0}
        />
      }
      totalTimer={inferenceState.layoutTimer.total}
    >
      <InferenceSpeakingPlay {...inferenceState} startPractice={startPractice} />
    </GameLayout>
  );
}

