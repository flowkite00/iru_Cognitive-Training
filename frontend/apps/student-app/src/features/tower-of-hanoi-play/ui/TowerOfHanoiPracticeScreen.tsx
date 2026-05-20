import type { AudioPlayer, AudioSource } from 'expo-audio';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import hanoiBackgroundImage from '@/assets/images/hanoi/hanoi-background.png';
import hanoiBigToTargetAudio from '@/assets/sounds/practice/tower-of-hanoi/big-to-target.mp3';
import hanoiRuleGuideAudio from '@/assets/sounds/practice/tower-of-hanoi/rule-guide.mp3';
import hanoiSmallToMiddleAudio from '@/assets/sounds/practice/tower-of-hanoi/small-to-middle.mp3';
import hanoiSmallToTargetAudio from '@/assets/sounds/practice/tower-of-hanoi/small-to-target.mp3';
import {
  playAudioSourceWithCompletion,
  PRACTICE_CORRECT_FEEDBACK_AUDIO,
  stopAndRemoveAudioPlayer,
} from '@/src/shared/audio';
import { GameLayout } from '@/src/widgets/game-layout';

import { TowerOfHanoiPlay } from './TowerOfHanoiPlay';
import { styles } from './TowerOfHanoiPlay.styles';
import type { HanoiPuzzleConfig } from '../model/types';
import { useTowerOfHanoiPlay } from '../model/useTowerOfHanoiPlay';

const TOWER_OF_HANOI_GAME_ROUTE = '/games/problem-solving/tower-of-hanoi' as Href;

const HANOI_RULE_GUIDE_AUDIO: AudioSource = hanoiRuleGuideAudio;
const HANOI_MOVE_SMALL_TO_MIDDLE_AUDIO: AudioSource = hanoiSmallToMiddleAudio;
const HANOI_MOVE_BIG_TO_TARGET_AUDIO: AudioSource = hanoiBigToTargetAudio;
const HANOI_MOVE_SMALL_TO_TARGET_AUDIO: AudioSource = hanoiSmallToTargetAudio;
const HANOI_RULE_GUIDE_AUDIO_FALLBACK_MS = 12000;
const HANOI_INSTRUCTION_AUDIO_FALLBACK_MS = 5200;
const PRACTICE_COMPLETE_TEXT = {
  completeTitle: '연습 완료',
  goToGame: '게임으로 돌아가기',
  retry: '다시 해보기',
  timeoutTitle: '시간 종료',
} as const;

type PracticeInstructionKey = 'rule' | 'move-0' | 'move-1' | 'move-2';

const PRACTICE_INSTRUCTIONS: Record<
  PracticeInstructionKey,
  {
    audio: AudioSource | null;
    stepNumber: number | null;
    text: string;
    title: string;
  }
> = {
  rule: {
    audio: HANOI_RULE_GUIDE_AUDIO,
    stepNumber: null,
    text: '작은 원반 위에 큰 원반을 올릴 수 없어요. 안내하는 원반을 안내하는 기둥으로 옮겨보세요.',
    title: '연습 규칙',
  },
  'move-0': {
    audio: HANOI_MOVE_SMALL_TO_MIDDLE_AUDIO,
    stepNumber: 1,
    text: '작은 원반을 가운데 기둥으로 옮겨보세요.',
    title: '이번에 옮길 원반',
  },
  'move-1': {
    audio: HANOI_MOVE_BIG_TO_TARGET_AUDIO,
    stepNumber: 2,
    text: '큰 원반을 오른쪽 기둥으로 옮겨보세요.',
    title: '이번에 옮길 원반',
  },
  'move-2': {
    audio: HANOI_MOVE_SMALL_TO_TARGET_AUDIO,
    stepNumber: 3,
    text: '작은 원반을 오른쪽 기둥으로 옮겨보세요.',
    title: '이번에 옮길 원반',
  },
};

const PRACTICE_CONFIG: HanoiPuzzleConfig = {
  difficultyLevel: 1,
  diskCount: 2,
  disks: [
    { color: '#7db7a5', id: 'practice-large', size: 2 },
    { color: '#f4c36a', id: 'practice-small', size: 1 },
  ],
  minMoves: 3,
  mode: 'forward',
  startPeg: 'a',
  targetPeg: 'c',
  timeLimitMs: 90_000,
};

export function TowerOfHanoiPracticeScreen() {
  const [completedInstructionKeys, setCompletedInstructionKeys] = useState<
    Partial<Record<PracticeInstructionKey, boolean>>
  >({});
  const guideAudioPlayerRef = useRef<AudioPlayer | null>(null);
  const guideAudioSubscriptionRef = useRef<{ remove: () => void } | null>(null);
  const feedbackAudioPlayerRef = useRef<AudioPlayer | null>(null);

  useFocusEffect(
    useCallback(() => {
      return () => {
        guideAudioSubscriptionRef.current?.remove();
        guideAudioSubscriptionRef.current = null;
        stopAndRemoveAudioPlayer(guideAudioPlayerRef.current);
        guideAudioPlayerRef.current = null;
        stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
        feedbackAudioPlayerRef.current = null;
      };
    }, []),
  );
  const hanoiState = useTowerOfHanoiPlay({
    config: PRACTICE_CONFIG,
    disableTimeLimit: true,
    guidedMoves: true,
    initiallyStarted: true,
    persistResults: false,
  });
  const { startGame } = hanoiState;
  const shouldPlayRuleInstruction =
    hanoiState.phase === 'playing' &&
    HANOI_RULE_GUIDE_AUDIO != null &&
    !completedInstructionKeys.rule;
  const instructionKey: PracticeInstructionKey = shouldPlayRuleInstruction
    ? 'rule'
    : (`move-${Math.min(hanoiState.moveCount, 2)}` as PracticeInstructionKey);
  const currentInstruction = PRACTICE_INSTRUCTIONS[instructionKey];
  const isInstructionComplete =
    currentInstruction.audio == null || completedInstructionKeys[instructionKey] === true;
  const canMove =
    hanoiState.phase === 'playing' && instructionKey !== 'rule' && isInstructionComplete;
  const isPracticeComplete = hanoiState.phase === 'cleared' || hanoiState.phase === 'timed-out';
  const startPracticeGame = useCallback(() => {
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;
    setCompletedInstructionKeys({});
    startGame();
  }, [startGame]);
  const returnToGame = useCallback(() => {
    guideAudioSubscriptionRef.current?.remove();
    guideAudioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(guideAudioPlayerRef.current);
    guideAudioPlayerRef.current = null;
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;
    router.replace(TOWER_OF_HANOI_GAME_ROUTE);
  }, []);

  useEffect(() => {
    guideAudioSubscriptionRef.current?.remove();
    guideAudioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(guideAudioPlayerRef.current);
    guideAudioPlayerRef.current = null;

    if (hanoiState.phase !== 'playing' || !currentInstruction.audio) {
      return undefined;
    }

    let hasCompletedInstruction = false;
    const completeInstruction = () => {
      if (hasCompletedInstruction) {
        return;
      }

      hasCompletedInstruction = true;
      guideAudioSubscriptionRef.current?.remove();
      guideAudioSubscriptionRef.current = null;
      setCompletedInstructionKeys((current) => ({
        ...current,
        [instructionKey]: true,
      }));
    };

    const { cleanup, player } = playAudioSourceWithCompletion(currentInstruction.audio, {
      downloadFirst: true,
      fallbackMs:
        instructionKey === 'rule'
          ? HANOI_RULE_GUIDE_AUDIO_FALLBACK_MS
          : HANOI_INSTRUCTION_AUDIO_FALLBACK_MS,
      onComplete: completeInstruction,
      updateInterval: 200,
      warnLabel: 'tower of hanoi practice instruction audio',
    });

    guideAudioPlayerRef.current = player;

    return () => {
      guideAudioSubscriptionRef.current?.remove();
      guideAudioSubscriptionRef.current = null;
      if (guideAudioPlayerRef.current === player) {
        guideAudioPlayerRef.current = null;
      }
      cleanup();
    };
  }, [currentInstruction.audio, hanoiState.phase, instructionKey]);

  useEffect(() => {
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;

    if (hanoiState.phase !== 'cleared') {
      return undefined;
    }

    const { cleanup, player } = playAudioSourceWithCompletion(PRACTICE_CORRECT_FEEDBACK_AUDIO, {
      downloadFirst: true,
      onComplete: () => undefined,
      warnLabel: 'tower of hanoi practice complete feedback audio',
    });

    feedbackAudioPlayerRef.current = player;

    return () => {
      if (feedbackAudioPlayerRef.current === player) {
        feedbackAudioPlayerRef.current = null;
      }
      cleanup();
    };
  }, [hanoiState.phase]);

  return (
    <GameLayout
      activeGameId="tower-of-hanoi"
      areaId="problem-solving"
      isAttentionMonitoringActive={false}
      isAreaComplete={false}
      onPracticeExit={hanoiState.phase === 'playing' ? returnToGame : undefined}
      practiceExitLabel="게임으로 가기"
      questionTimer={hanoiState.layoutTimer.question}
      remainingQuestionCount={hanoiState.phase === 'timed-out' ? 1 : hanoiState.remainingCount}
      showTimer={false}
      softenChrome
      immersivePlayArea
      stageBackground={
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          contentPosition="bottom center"
          priority="high"
          source={hanoiBackgroundImage}
          style={styles.backgroundImage}
          transition={0}
        />
      }
      stageOverlay={
        isPracticeComplete ? (
          <View style={styles.practiceCompleteOverlay}>
            <Image
              blurRadius={8}
              cachePolicy="memory-disk"
              contentFit="cover"
              contentPosition="bottom center"
              pointerEvents="none"
              source={hanoiBackgroundImage}
              style={styles.practiceCompleteBlurBackground}
              transition={0}
            />
            <View pointerEvents="none" style={styles.practiceCompleteTint} />
            <View style={styles.practiceCompletePanel}>
              <Text style={styles.practiceCompleteTitle}>
                {hanoiState.phase === 'timed-out'
                  ? PRACTICE_COMPLETE_TEXT.timeoutTitle
                  : PRACTICE_COMPLETE_TEXT.completeTitle}
              </Text>
              <View style={styles.practiceCompleteActionRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={startPracticeGame}
                  style={({ pressed }) => [
                    styles.practiceCompleteSecondaryButton,
                    pressed && styles.buttonPressed,
                  ]}
                >
                  <Text style={styles.practiceCompleteSecondaryButtonText}>
                    {PRACTICE_COMPLETE_TEXT.retry}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={returnToGame}
                  style={({ pressed }) => [
                    styles.practiceCompletePrimaryButton,
                    pressed && styles.buttonPressed,
                  ]}
                >
                  <Text style={styles.practiceCompletePrimaryButtonText}>
                    {PRACTICE_COMPLETE_TEXT.goToGame}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : undefined
      }
      totalTimer={hanoiState.layoutTimer.total}
    >
      <TowerOfHanoiPlay
        {...hanoiState}
        introMode="practice"
        practiceCanMove={canMove}
        practiceGuideStep={currentInstruction.stepNumber}
        practiceGuideText={currentInstruction.text}
        practiceGuideTitle={currentInstruction.title}
        returnToGame={returnToGame}
        startGame={startPracticeGame}
      />
    </GameLayout>
  );
}
