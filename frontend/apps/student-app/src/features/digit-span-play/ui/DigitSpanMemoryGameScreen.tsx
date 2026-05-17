import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useState } from 'react';

import backgroundImage from '@/assets/images/background2.png';
import digitSpanStageBackgroundImage from '@/assets/images/digit-span/ChatGPT Image 2026년 5월 15일 오후 04_34_12.png';
import { AssignedGameGate } from '@/src/features/session-flow';
import { GameStartOverlay, useGameStartGate } from '@/src/shared/audio';
import { GameIntroLayout } from '@/src/widgets/game-intro-layout';
import { GameLayout } from '@/src/widgets/game-layout';

import { DigitSpanMemoryPlay } from './DigitSpanMemoryPlay';
import { useDigitSpanMemoryPlay } from '../model/useDigitSpanMemoryPlay';

const DIGIT_SPAN_PRACTICE_ROUTE = '/games/memory/digit-span-practice' as Href;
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
  const startGate = useGameStartGate({
    isGameActive: digitSpanState.stage !== 'intro' && digitSpanState.stage !== 'finished',
    isStageReady: isPlayBackgroundReady,
    pauseGame: digitSpanState.pauseGame,
    resumeGame: digitSpanState.resumeGame,
    startGame: digitSpanState.startGame,
  });
  const startPractice = useCallback(() => {
    router.push(DIGIT_SPAN_PRACTICE_ROUTE);
  }, []);
  const handlePlayBackgroundReady = useCallback(() => {
    setIsPlayBackgroundReady(true);
  }, []);
  const guideTextOverride = getDigitSpanGuideText(digitSpanState);

  if (digitSpanState.stage === 'intro') {
    return (
      <GameIntroLayout
        activeGameId="digit-span"
        areaId="memory"
        backgroundImage={backgroundImage}
        frameless
        stageOverlay={
          startGate.isStartGateActive ? (
            <GameStartOverlay
              backgroundSource={digitSpanStageBackgroundImage}
              showStartCue={startGate.showStartCue}
            />
          ) : null
        }
      >
        <DigitSpanMemoryPlay
          {...digitSpanState}
          startGame={startGate.startGame}
          startPractice={startPractice}
        />
      </GameIntroLayout>
    );
  }

  return (
    <GameLayout
      activeGameId="digit-span"
      areaId="memory"
      guideTextOverride={guideTextOverride}
      isAttentionMonitoringActive={
        !digitSpanState.isPaused &&
        !startGate.isStartGateActive &&
        digitSpanState.stage !== 'finished'
      }
      isAreaComplete={digitSpanState.stage === 'finished'}
      isPauseBackdropActive={digitSpanState.isPaused && !startGate.isStartGateActive}
      isStageBackgroundReady={isPlayBackgroundReady}
      immersivePlayArea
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
      stageOverlay={
        startGate.isStartGateActive ? (
          <GameStartOverlay
            backgroundSource={digitSpanStageBackgroundImage}
            showStartCue={startGate.showStartCue}
          />
        ) : null
      }
      totalTimer={digitSpanState.layoutTimer.total}
    >
      <DigitSpanMemoryPlay {...digitSpanState} startPractice={startPractice} />
    </GameLayout>
  );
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
