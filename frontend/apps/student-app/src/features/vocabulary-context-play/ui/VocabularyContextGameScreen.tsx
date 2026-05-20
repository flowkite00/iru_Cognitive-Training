import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import backgroundImage from '@/assets/images/background2.png';
import vocabularyContextBackgroundImage from '@/assets/images/vocabulary-context/vocabulary-context-background.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameStartOverlayHost, useGameStartGate } from '@/src/shared/audio';
import { AssetLoadingOverlay } from '@/src/shared/ui';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { VocabularyContextPlay } from './VocabularyContextPlay';
import { styles } from './VocabularyContextPlay.styles';
import { useVocabularyContextPlay } from '../model/useVocabularyContextPlay';

const VOCABULARY_CONTEXT_PRACTICE_ROUTE = '/games/language/vocabulary-context-practice' as Href;

export function VocabularyContextGameScreen() {
  return (
    <AssignedGameGate areaId="language" gameId="vocabulary-context">
      <VocabularyContextGameContent />
    </AssignedGameGate>
  );
}

function VocabularyContextGameContent() {
  const vocabularyState = useVocabularyContextPlay();
  const [isPlayBackgroundReady, setIsPlayBackgroundReady] = useState(false);
  const startGate = useGameStartGate({
    isGameActive: vocabularyState.phase !== 'intro' && vocabularyState.phase !== 'done',
    isStageReady: isPlayBackgroundReady,
    pauseGame: vocabularyState.pauseGame,
    resumeGame: vocabularyState.resumeGame,
    startGame: () => vocabularyState.startGame({ startPaused: true }),
  });
  const startPractice = useCallback(() => {
    router.push(VOCABULARY_CONTEXT_PRACTICE_ROUTE);
  }, []);
  const handlePlayBackgroundReady = useCallback(() => {
    setIsPlayBackgroundReady(true);
  }, []);

  if (vocabularyState.phase === 'intro') {
    return (
      <GameStartOverlayHost
        backgroundSource={vocabularyContextBackgroundImage}
        isActive={startGate.isStartGateActive}
        showStartCue={startGate.showStartCue}
      >
        <GameIntroLayout
          activeGameId="vocabulary-context"
          areaId="language"
          backgroundImage={backgroundImage}
          frameless
        >
          <VocabularyContextPlay
            {...vocabularyState}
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
        backgroundSource={vocabularyContextBackgroundImage}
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
            source={vocabularyContextBackgroundImage}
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
      backgroundSource={vocabularyContextBackgroundImage}
      isActive={startGate.isStartGateActive}
      showStartCue={startGate.showStartCue}
    >
      <GameLayout
      activeGameId="vocabulary-context"
      areaId="language"
      completionOverlayBackground={vocabularyContextBackgroundImage}
      completionOverlayVariant="soft"
      debugSkipButtonStyle={styles.vocabularyDebugSkipButton}
      immersivePlayArea
      mainBgmPlaybackMode="game-play"
      isAttentionMonitoringActive={
        !vocabularyState.isPaused &&
        !startGate.isStartGateActive &&
        vocabularyState.phase !== 'done'
      }
      isAreaComplete={vocabularyState.phase === 'done'}
      isPauseBackdropActive={vocabularyState.isPaused && !startGate.isStartGateActive}
      onGuidePress={vocabularyState.skipGame}
      onPausePress={vocabularyState.pauseGame}
      onResumePress={vocabularyState.resumeGame}
      pauseBackdropBackground={vocabularyContextBackgroundImage}
      pauseButtonPlacement="header"
      pauseDialogVariant="soft"
      questionTimer={vocabularyState.layoutTimer.question}
      remainingQuestionCount={vocabularyState.remainingCount}
      showPauseButton={
        !startGate.isStartGateActive &&
        !vocabularyState.isPaused &&
        vocabularyState.phase !== 'done'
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
          source={vocabularyContextBackgroundImage}
          style={styles.backgroundImage}
          transition={0}
        />
      }
      totalTimer={vocabularyState.layoutTimer.total}
      >
        <VocabularyContextPlay {...vocabularyState} startPractice={startPractice} />
      </GameLayout>
    </GameStartOverlayHost>
  );
}

