import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';

import backgroundImage from '@/assets/images/background2.png';
import ravenMatricesBackgroundImage from '@/assets/images/raven/raven-matrices-background.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { RavenMatricesPlay } from './RavenMatricesPlay';
import { styles } from './RavenMatricesShared.styles';
import { useRavenMatricesPlay } from '../model/useRavenMatricesPlay';

const RAVEN_MATRICES_PRACTICE_ROUTE = '/games/problem-solving/raven-matrices-practice' as Href;

export function RavenMatricesGameScreen() {
  return (
    <AssignedGameGate areaId="problem-solving" gameId="raven-matrices">
      <RavenMatricesGameContent />
    </AssignedGameGate>
  );
}

function RavenMatricesGameContent() {
  const ravenMatricesState = useRavenMatricesPlay();
  const startPractice = () => {
    router.push(RAVEN_MATRICES_PRACTICE_ROUTE);
  };

  if (ravenMatricesState.phase === 'intro') {
    return (
      <GameIntroLayout
        activeGameId="raven-matrices"
        areaId="problem-solving"
        backgroundImage={backgroundImage}
        frameless
      >
        <RavenMatricesPlay {...ravenMatricesState} startPractice={startPractice} />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="raven-matrices"
      areaId="problem-solving"
      immersivePlayArea
      isAttentionMonitoringActive={
        ravenMatricesState.phase === 'play' &&
        !ravenMatricesState.isPaused &&
        !ravenMatricesState.isSessionComplete
      }
      isAreaComplete={ravenMatricesState.isSessionComplete}
      isPauseBackdropActive={ravenMatricesState.isPaused}
      onPausePress={ravenMatricesState.pauseGame}
      onResumePress={ravenMatricesState.resumeGame}
      questionTimer={ravenMatricesState.layoutTimer.question}
      remainingQuestionCount={ravenMatricesState.remainingQuestionCount}
      isPauseButtonDisabled={ravenMatricesState.isInteractionLocked}
      showPauseButton={
        ravenMatricesState.phase === 'play' &&
        !ravenMatricesState.isPaused &&
        !ravenMatricesState.isSessionComplete
      }
      showTimer={false}
      softenChrome
      stageBackground={
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          priority="high"
          source={ravenMatricesBackgroundImage}
          style={styles.backgroundImage}
          transition={0}
        />
      }
      totalTimer={ravenMatricesState.layoutTimer.total}
    >
      <RavenMatricesPlay
        {...ravenMatricesState}
        startPractice={startPractice}
      />
    </GameLayout>
  );
}
