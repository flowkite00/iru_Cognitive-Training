import { Image } from 'expo-image';
import { router } from 'expo-router';

import backgroundImage from '@/assets/images/background2.png';
import situationalSpeakingBackgroundImage from '@/assets/images/situational-speaking/situational-speaking-background.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { SituationalSpeakingPlay } from './SituationalSpeakingPlay';
import { styles } from './SituationalSpeakingShared.styles';
import { useSituationalSpeakingPlay } from '../model/useSituationalSpeakingPlay';

export function SituationalSpeakingGameScreen() {
  return (
    <AssignedGameGate areaId="language" gameId="situational-speaking">
      <SituationalSpeakingGameContent />
    </AssignedGameGate>
  );
}

function SituationalSpeakingGameContent() {
  const situationalSpeakingState = useSituationalSpeakingPlay();
  const startPractice = () => {
    router.push('/games/language/situational-speaking-practice');
  };

  if (situationalSpeakingState.phase === 'intro') {
    return (
      <GameIntroLayout
        activeGameId="situational-speaking"
        areaId="language"
        backgroundImage={backgroundImage}
        frameless
      >
        <SituationalSpeakingPlay {...situationalSpeakingState} startPractice={startPractice} />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="situational-speaking"
      areaId="language"
      immersivePlayArea
      isAttentionMonitoringActive={
        !situationalSpeakingState.isPaused && situationalSpeakingState.phase === 'playing'
      }
      isAreaComplete={situationalSpeakingState.sessionEnded}
      isPauseBackdropActive={situationalSpeakingState.isPaused}
      onPausePress={situationalSpeakingState.pauseGame}
      onResumePress={situationalSpeakingState.resumeGame}
      questionTimer={situationalSpeakingState.layoutTimer.question}
      remainingQuestionCount={situationalSpeakingState.remainingCount}
      isPauseButtonDisabled={
        !situationalSpeakingState.isQuestionReady ||
        situationalSpeakingState.selectedChoiceId !== null
      }
      showPauseButton={
        !situationalSpeakingState.isPaused &&
        situationalSpeakingState.phase === 'playing' &&
        !situationalSpeakingState.sessionEnded
      }
      showTimer={false}
      softenChrome
      stageBackground={
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          priority="high"
          source={situationalSpeakingBackgroundImage}
          style={styles.backgroundImage}
          transition={0}
        />
      }
      totalTimer={situationalSpeakingState.layoutTimer.total}
    >
      <SituationalSpeakingPlay {...situationalSpeakingState} startPractice={startPractice} />
    </GameLayout>
  );
}
