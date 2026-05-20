import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import backgroundImage from '@/assets/images/background2.png';
import digitBoardImage from '@/assets/images/digit-span/board.png';
import digitSpanStageBackgroundImage from '@/assets/images/digit-span/ChatGPT Image 2026년 5월 15일 오후 04_34_12.png';
import digitEightImage from '@/assets/images/digit-span/eight.png';
import digitFiveImage from '@/assets/images/digit-span/five.png';
import digitFourImage from '@/assets/images/digit-span/four.png';
import digitNineImage from '@/assets/images/digit-span/nine.png';
import digitOneImage from '@/assets/images/digit-span/one.png';
import digitSevenImage from '@/assets/images/digit-span/seven.png';
import digitSixImage from '@/assets/images/digit-span/six.png';
import digitThreeImage from '@/assets/images/digit-span/three.png';
import digitTwoImage from '@/assets/images/digit-span/two.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { preloadImageAssets } from '@/src/shared/assets';
import { GameStartOverlayHost, useGameStartGate } from '@/src/shared/audio';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { DigitSpanMemoryPlay } from './DigitSpanMemoryPlay';
import { useDigitSpanMemoryPlay } from '../model/useDigitSpanMemoryPlay';

const DIGIT_SPAN_PRACTICE_ROUTE = '/games/memory/digit-span-practice' as Href;
const DIGIT_SPAN_PLAY_IMAGE_ASSETS = [
  digitSpanStageBackgroundImage,
  digitBoardImage,
  digitOneImage,
  digitTwoImage,
  digitThreeImage,
  digitFourImage,
  digitFiveImage,
  digitSixImage,
  digitSevenImage,
  digitEightImage,
  digitNineImage,
] as const;
const DIGIT_SPAN_GUIDE_TEXT = {
  backwardInput: '반대로 눌러보아요',
  done: '잘했어요! 다음 문제로 넘어가요',
  forwardInput: '들리는 순서대로 눌러보아요',
  listen: '집중해서 숫자를 들어보아요',
  moveNext: '다음 문제로 넘어가요',
  transition: '이제 반대로 눌러요',
} as const;

export function DigitSpanMemoryGameScreen() {
  return (
    <AssignedGameGate areaId="memory" gameId="digit-span">
      <DigitSpanMemoryGameContent />
    </AssignedGameGate>
  );
}

function DigitSpanMemoryGameContent() {
  const digitSpanState = useDigitSpanMemoryPlay();
  const [isPlayBackgroundReady, setIsPlayBackgroundReady] = useState(false);
  const [arePlayAssetsReady, setArePlayAssetsReady] = useState(false);
  const [mountedAssetKeys, setMountedAssetKeys] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const areMountedAssetsReady = DIGIT_SPAN_PLAY_IMAGE_ASSETS.every((_asset, index) =>
    mountedAssetKeys.has(getDigitSpanPlayAssetKey(index)),
  );
  const isPlayStageReady = isPlayBackgroundReady && arePlayAssetsReady && areMountedAssetsReady;
  const startGate = useGameStartGate({
    isGameActive: digitSpanState.stage !== 'intro' && digitSpanState.stage !== 'finished',
    isStageReady: isPlayStageReady,
    pauseGame: digitSpanState.pauseGame,
    resumeGame: digitSpanState.resumeGame,
    startGame: () => digitSpanState.startGame({ startPaused: true }),
  });
  const startPractice = useCallback(() => {
    router.push(DIGIT_SPAN_PRACTICE_ROUTE);
  }, []);
  const handlePlayBackgroundReady = useCallback(() => {
    setIsPlayBackgroundReady(true);
  }, []);
  const handleMountedAssetLoaded = useCallback((assetKey: string) => {
    setMountedAssetKeys((currentKeys) => {
      if (currentKeys.has(assetKey)) {
        return currentKeys;
      }

      const nextKeys = new Set(currentKeys);
      nextKeys.add(assetKey);
      return nextKeys;
    });
  }, []);
  const guideTextOverride = getDigitSpanGuideText(digitSpanState);

  useEffect(() => {
    let isMounted = true;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const preloadPlayAssets = () => {
      preloadImageAssets(DIGIT_SPAN_PLAY_IMAGE_ASSETS)
        .then((didPreload) => {
          if (!isMounted) {
            return;
          }

          if (didPreload) {
            setArePlayAssetsReady(true);
            return;
          }

          retryTimer = setTimeout(preloadPlayAssets, 500);
        })
        .catch(() => {
          if (isMounted) {
            retryTimer = setTimeout(preloadPlayAssets, 500);
          }
        });
    };

    preloadPlayAssets();

    return () => {
      isMounted = false;
      if (retryTimer) {
        clearTimeout(retryTimer);
      }
    };
  }, []);

  if (digitSpanState.stage === 'intro') {
    return (
      <GameStartOverlayHost
        backgroundSource={digitSpanStageBackgroundImage}
        isActive={startGate.isStartGateActive}
        showStartCue={startGate.showStartCue}
      >
        <GameIntroLayout
          activeGameId="digit-span"
          areaId="memory"
          backgroundImage={backgroundImage}
          frameless
        >
          <DigitSpanMemoryPlay
            {...digitSpanState}
            startGame={startGate.startGame}
            startPractice={startPractice}
          />
        </GameIntroLayout>
      </GameStartOverlayHost>
    );
  }

  return (
    <GameStartOverlayHost
      backgroundSource={digitSpanStageBackgroundImage}
      isActive={startGate.isStartGateActive}
      showStartCue={startGate.showStartCue}
    >
      <GameLayout
      activeGameId="digit-span"
      areaId="memory"
      guideTextOverride={guideTextOverride}
      mainBgmPlaybackMode="game-play"
      isAttentionMonitoringActive={
        !digitSpanState.isPaused &&
        !startGate.isStartGateActive &&
        digitSpanState.stage !== 'finished'
      }
      isAreaComplete={digitSpanState.stage === 'finished'}
      isPauseBackdropActive={digitSpanState.isPaused && !startGate.isStartGateActive}
      isStageBackgroundReady={isPlayStageReady}
      immersivePlayArea
      onGuidePress={digitSpanState.skipGame}
      onPausePress={digitSpanState.pauseGame}
      onResumePress={digitSpanState.resumeGame}
      pauseBackdropBackground={digitSpanStageBackgroundImage}
      questionTimer={digitSpanState.layoutTimer.question}
      remainingQuestionCount={digitSpanState.remainingCount}
      isPauseButtonDisabled={
        !digitSpanState.isInputReady || digitSpanState.outcome !== null
      }
      showPauseButton={
        !startGate.isStartGateActive &&
        !digitSpanState.isPaused &&
        digitSpanState.stage === 'playing'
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
          source={digitSpanStageBackgroundImage}
          style={{ height: '100%', width: '100%' }}
          transition={0}
        />
      }
      totalTimer={digitSpanState.layoutTimer.total}
      >
        <>
          <MountedDigitSpanPlayAssetImages onAssetLoaded={handleMountedAssetLoaded} />
          <DigitSpanMemoryPlay {...digitSpanState} startPractice={startPractice} />
        </>
      </GameLayout>
    </GameStartOverlayHost>
  );
}

function MountedDigitSpanPlayAssetImages({
  onAssetLoaded,
}: {
  onAssetLoaded: (assetKey: string) => void;
}) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{
        height: 2,
        left: 0,
        opacity: 0,
        overflow: 'hidden',
        position: 'absolute',
        top: 0,
        width: 2,
        zIndex: 0,
      }}
    >
      {DIGIT_SPAN_PLAY_IMAGE_ASSETS.map((source, index) => {
        const assetKey = getDigitSpanPlayAssetKey(index);

        return (
          <Image
            cachePolicy="memory-disk"
            contentFit="contain"
            key={assetKey}
            onError={() => onAssetLoaded(assetKey)}
            onLoad={() => onAssetLoaded(assetKey)}
            priority="high"
            source={source}
            style={{ height: 2, opacity: 0, width: 2 }}
            transition={0}
          />
        );
      })}
    </View>
  );
}

function getDigitSpanPlayAssetKey(index: number) {
  return `digit-span-play-${index}`;
}

function getDigitSpanGuideText({
  isSpeaking,
  mode,
  outcome,
  stage,
}: ReturnType<typeof useDigitSpanMemoryPlay>) {
  if (stage === 'transition') {
    return DIGIT_SPAN_GUIDE_TEXT.transition;
  }

  if (outcome) {
    return outcome === 'success' ? DIGIT_SPAN_GUIDE_TEXT.done : DIGIT_SPAN_GUIDE_TEXT.moveNext;
  }

  if (isSpeaking) {
    return DIGIT_SPAN_GUIDE_TEXT.listen;
  }

  return mode === 'forward'
    ? DIGIT_SPAN_GUIDE_TEXT.forwardInput
    : DIGIT_SPAN_GUIDE_TEXT.backwardInput;
}
