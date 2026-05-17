import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioSource,
  type AudioStatus,
} from 'expo-audio';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import nightImage from '@/assets/images/star-position/night.png';
import yellowStarImage from '@/assets/images/star-position/yellow-star.png';
import starPositionMemorizeGuideAudio from '@/assets/sounds/practice/star-position/memorize-guide.mp3';
import starPositionRecallGuideAudio from '@/assets/sounds/practice/star-position/recall-guide.mp3';
import {
  PRACTICE_CORRECT_FEEDBACK_AUDIO,
  PRACTICE_CORRECT_FEEDBACK_TEXT,
  PRACTICE_WRONG_FEEDBACK_AUDIO,
  PRACTICE_WRONG_FEEDBACK_TEXT,
  playAudioSourceWithCompletion,
  stopAndRemoveAudioPlayer,
} from '@/src/shared/audio';
import { AssetLoadingOverlay, PracticeCompletionOverlay } from '@/src/shared/ui';
import { GameLayout } from '@/src/widgets/game-layout';

import { styles } from './StarPositionMemoryShared.styles';

type PracticePhase = 'memorize' | 'recall' | 'feedback' | 'complete';
type PracticeInstructionKey = 'memorize' | 'recall';

type PracticeFeedback = {
  audio: AudioSource | null;
  isCorrect: boolean;
  message: string;
};

const STAR_POSITION_GAME_ROUTE = '/games/memory/star-position' as Href;

const PRACTICE_SLOT_INDICES = [0, 1, 2] as const;
const PRACTICE_TARGET_SLOT_INDICES = [0, 2, 1] as const;
const CUE_DISPLAY_MS = 1000;
const CUE_GAP_MS = 260;

const STAR_POSITION_MEMORIZE_AUDIO: AudioSource = starPositionMemorizeGuideAudio;
const STAR_POSITION_RECALL_AUDIO: AudioSource = starPositionRecallGuideAudio;

const KOREAN_TEXT = {
  area: '기억력',
  completeBody:
    '별 3개의 위치를 순서대로 잘 기억했어요. 이제 게임으로 돌아가서 별 위치 기억하기를 시작해볼게요.',
  completeTitle: '연습 완료',
  correctMessage: '별이 있던 자리를 순서대로 잘 눌렀어요.',
  correctTitle: '맞았어요!',
  goToGame: '게임으로 돌아가기',
  recallGuide: '별이 있던 자리를 순서대로 눌러보세요.',
  retry: '다시 해보기',
  wrongMessage: '괜찮아요. 반짝이는 정답 별을 다시 눌러보세요.',
  wrongTitle: '다시 눌러볼게요',
} as const;

export function StarPositionMemoryPracticeScreen() {
  const [phase, setPhase] = useState<PracticePhase>('memorize');
  const [cueStep, setCueStep] = useState(0);
  const [selectedSlotIndices, setSelectedSlotIndices] = useState<number[]>([]);
  const [correctionSlotIndex, setCorrectionSlotIndex] = useState<number | null>(null);
  const [completedInstructionKeys, setCompletedInstructionKeys] = useState<
    Partial<Record<PracticeInstructionKey, boolean>>
  >({});
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [isFeedbackAudioComplete, setIsFeedbackAudioComplete] = useState(true);
  const [isPlayBackgroundReady, setIsPlayBackgroundReady] = useState(false);
  const instructionAudioPlayerRef = useRef<AudioPlayer | null>(null);
  const feedbackAudioPlayerRef = useRef<AudioPlayer | null>(null);

  useFocusEffect(
    useCallback(() => {
      return () => {
        stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
        instructionAudioPlayerRef.current = null;
        stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
        feedbackAudioPlayerRef.current = null;
      };
    }, []),
  );

  const currentInstructionKey = useMemo<PracticeInstructionKey | null>(() => {
    if (phase === 'memorize' && !completedInstructionKeys.memorize) {
      return 'memorize';
    }

    if (phase === 'recall' && !completedInstructionKeys.recall) {
      return 'recall';
    }

    return null;
  }, [completedInstructionKeys, phase]);

  const currentInstructionAudio = useMemo(() => {
    if (currentInstructionKey === 'memorize') {
      return STAR_POSITION_MEMORIZE_AUDIO;
    }

    if (currentInstructionKey === 'recall') {
      return STAR_POSITION_RECALL_AUDIO;
    }

    return null;
  }, [currentInstructionKey]);

  const isInstructionComplete =
    currentInstructionKey == null ||
    currentInstructionAudio == null ||
    completedInstructionKeys[currentInstructionKey] === true;
  const visibleCueSlotIndex =
    phase === 'memorize' && cueStep % 2 === 0
      ? PRACTICE_TARGET_SLOT_INDICES[Math.floor(cueStep / 2)]
      : null;
  const expectedSlotIndex = PRACTICE_TARGET_SLOT_INDICES[selectedSlotIndices.length];
  const remainingCount = phase === 'complete' ? 0 : 1;
  const shouldShowPlayBackground =
    phase === 'memorize' || phase === 'recall' || phase === 'feedback';

  const returnToGame = useCallback(() => {
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;
    router.replace(STAR_POSITION_GAME_ROUTE);
  }, []);
  const handlePlayBackgroundReady = useCallback(() => {
    setIsPlayBackgroundReady(true);
  }, []);

  const restartPractice = useCallback(() => {
    setPhase('memorize');
    setCueStep(0);
    setSelectedSlotIndices([]);
    setCorrectionSlotIndex(null);
    setCompletedInstructionKeys({});
    setFeedback(null);
    setIsFeedbackAudioComplete(true);
  }, []);

  const completeInstruction = useCallback((instructionKey: PracticeInstructionKey) => {
    setCompletedInstructionKeys((currentKeys) => ({
      ...currentKeys,
      [instructionKey]: true,
    }));
  }, []);

  const showFeedback = useCallback((nextFeedback: PracticeFeedback) => {
    setFeedback(nextFeedback);
    setIsFeedbackAudioComplete(nextFeedback.audio == null);
    setPhase('feedback');
  }, []);

  const retryCurrentSlot = useCallback(() => {
    setFeedback(null);
    setCorrectionSlotIndex(null);
    setIsFeedbackAudioComplete(true);
    setPhase('recall');
  }, []);

  const handleSlotPress = useCallback(
    (slotIndex: number) => {
      if (phase !== 'recall' || !isInstructionComplete || expectedSlotIndex == null) {
        return;
      }

      if (slotIndex !== expectedSlotIndex) {
        setCorrectionSlotIndex(expectedSlotIndex);
        showFeedback({
          audio: PRACTICE_WRONG_FEEDBACK_AUDIO,
          isCorrect: false,
          message: PRACTICE_WRONG_FEEDBACK_TEXT,
        });
        return;
      }

      const nextSelectedSlotIndices = [...selectedSlotIndices, slotIndex];
      setSelectedSlotIndices(nextSelectedSlotIndices);
      setCorrectionSlotIndex(null);

      if (nextSelectedSlotIndices.length >= PRACTICE_TARGET_SLOT_INDICES.length) {
        showFeedback({
          audio: PRACTICE_CORRECT_FEEDBACK_AUDIO,
          isCorrect: true,
          message: PRACTICE_CORRECT_FEEDBACK_TEXT,
        });
      }
    },
    [
      expectedSlotIndex,
      isInstructionComplete,
      phase,
      selectedSlotIndices,
      showFeedback,
    ],
  );

  const completePractice = useCallback(() => {
    setFeedback(null);
    setPhase('complete');
  }, []);

  useEffect(() => {
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;

    if (currentInstructionKey == null) {
      return undefined;
    }

    if (currentInstructionAudio == null) {
      return undefined;
    }

    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    });

    const player = createAudioPlayer(currentInstructionAudio, {
      keepAudioSessionActive: true,
      updateInterval: 250,
    });
    let hasCompletedInstruction = false;
    const markInstructionComplete = () => {
      if (hasCompletedInstruction) {
        return;
      }

      hasCompletedInstruction = true;
      completeInstruction(currentInstructionKey);
    };
    const subscription = player.addListener(
      'playbackStatusUpdate',
      (status: AudioStatus) => {
        if (
          status.didJustFinish ||
          (status.duration > 0 && status.currentTime >= status.duration)
        ) {
          markInstructionComplete();
        }
      },
    );

    instructionAudioPlayerRef.current = player;
    player.play();

    return () => {
      subscription.remove();
      if (instructionAudioPlayerRef.current === player) {
        instructionAudioPlayerRef.current = null;
      }
      stopAndRemoveAudioPlayer(player);
    };
  }, [completeInstruction, currentInstructionAudio, currentInstructionKey]);

  useEffect(() => {
    if (phase !== 'memorize' || !isInstructionComplete) {
      return undefined;
    }

    const totalCueSteps = PRACTICE_TARGET_SLOT_INDICES.length * 2;
    if (cueStep >= totalCueSteps) {
      const timeout = setTimeout(() => {
        setPhase('recall');
      }, CUE_GAP_MS);

      return () => clearTimeout(timeout);
    }

    const timeout = setTimeout(() => {
      setCueStep((currentStep) => currentStep + 1);
    }, cueStep % 2 === 0 ? CUE_DISPLAY_MS : CUE_GAP_MS);

    return () => clearTimeout(timeout);
  }, [cueStep, isInstructionComplete, phase]);

  useEffect(() => {
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;

    if (phase !== 'feedback' || feedback?.audio == null) {
      return undefined;
    }

    const { cleanup, player } = playAudioSourceWithCompletion(feedback.audio, {
      onComplete: () => setIsFeedbackAudioComplete(true),
      warnLabel: 'star position practice feedback audio',
    });
    feedbackAudioPlayerRef.current = player;

    return () => {
      if (feedbackAudioPlayerRef.current === player) {
        feedbackAudioPlayerRef.current = null;
      }
      cleanup();
    };
  }, [feedback?.audio, phase]);

  if (shouldShowPlayBackground && !isPlayBackgroundReady) {
    return (
      <View style={styles.playBackgroundLoadingScreen}>
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          onError={handlePlayBackgroundReady}
          onLoad={handlePlayBackgroundReady}
          priority="high"
          source={nightImage}
          style={styles.preloadBackgroundImage}
          transition={0}
        />
        <AssetLoadingOverlay />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.screenBackground,
        !shouldShowPlayBackground && styles.screenBackgroundPlain,
      ]}
    >
      {shouldShowPlayBackground ? (
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          onError={handlePlayBackgroundReady}
          onLoad={handlePlayBackgroundReady}
          pointerEvents="none"
          priority="high"
          source={nightImage}
          style={styles.screenBackgroundImage}
          transition={0}
        />
      ) : null}
      <GameLayout
        activeGameId="star-position"
        areaId="memory"
        immersivePlayArea={shouldShowPlayBackground}
        isAttentionMonitoringActive={false}
        isAreaComplete={false}
        onPracticeExit={phase === 'complete' ? undefined : returnToGame}
        practiceExitLabel={KOREAN_TEXT.goToGame}
        questionTimer={undefined}
        remainingQuestionCount={remainingCount}
        showTimer={false}
        skin="attention"
        softenChrome
        stageBackground={
          shouldShowPlayBackground ? (
            <Image
              cachePolicy="memory-disk"
              contentFit="cover"
              onError={handlePlayBackgroundReady}
              onLoad={handlePlayBackgroundReady}
              priority="high"
              source={nightImage}
              style={styles.nightBackground}
              transition={0}
            />
          ) : undefined
        }
        stageOverlay={
          phase === 'complete' ? (
            <PracticeCompletionOverlay
              backgroundSource={nightImage}
              onRetry={restartPractice}
              onReturnToGame={returnToGame}
              retryLabel={KOREAN_TEXT.retry}
              returnToGameLabel={KOREAN_TEXT.goToGame}
              title={KOREAN_TEXT.completeTitle}
            />
          ) : undefined
        }
        totalTimer={undefined}
      >
        <View style={styles.gameShell}>
        <View style={styles.boardFrame}>
          {shouldShowPlayBackground ? (
            <>
              <Text style={styles.guideText}>
                {phase === 'memorize'
                  ? '별이 나오는 자리를 잘 기억해보세요.'
                  : KOREAN_TEXT.recallGuide}
              </Text>

              <View style={styles.slotRow}>
                {PRACTICE_SLOT_INDICES.map((slotIndex) => {
                  const isVisibleCue = visibleCueSlotIndex === slotIndex;
                  const isSelected = selectedSlotIndices.includes(slotIndex);
                  const isCorrectionSlot = correctionSlotIndex === slotIndex;
                  const shouldShowSelected = isSelected && correctionSlotIndex == null;
                  const isInputEnabled =
                    phase === 'recall' && isInstructionComplete && feedback == null;

                  return (
                    <Pressable
                      accessibilityLabel={`star position slot ${slotIndex + 1}`}
                      accessibilityRole="button"
                      disabled={!isInputEnabled}
                      key={slotIndex}
                      onPress={() => handleSlotPress(slotIndex)}
                      style={({ pressed }) => [
                        styles.slotButton,
                        pressed && isInputEnabled && styles.buttonPressed,
                      ]}
                    >
                      <View
                        style={[
                          styles.slotDiamond,
                          phase !== 'memorize' && styles.slotDiamondRecall,
                        ]}
                      >
                        <View style={styles.slotDiamondInner}>
                          <View
                            style={[
                              styles.slotImageAligner,
                              (isVisibleCue || shouldShowSelected || isCorrectionSlot) &&
                                styles.slotImageGlow,
                              isCorrectionSlot && styles.slotImageCorrectionGlow,
                            ]}
                          >
                            <Image
                              contentFit="contain"
                              source={yellowStarImage}
                              style={[
                                styles.slotImage,
                                isVisibleCue && styles.slotImageActive,
                                shouldShowSelected && styles.slotImageSelected,
                                isCorrectionSlot && styles.slotImageCorrection,
                              ]}
                            />
                          </View>
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          {phase === 'feedback' && feedback ? (
            <View
              style={[
                styles.feedbackPanel,
                feedback.isCorrect ? styles.correctPanel : styles.wrongPanel,
              ]}
            >
              <Text
                style={[
                  styles.feedbackTitle,
                  feedback.isCorrect ? styles.correctText : styles.wrongText,
                ]}
              >
                {feedback.isCorrect
                  ? PRACTICE_CORRECT_FEEDBACK_TEXT
                  : PRACTICE_WRONG_FEEDBACK_TEXT}
              </Text>
              <Text style={styles.feedbackMessage}>{feedback.message}</Text>
              <Pressable
                disabled={!isFeedbackAudioComplete}
                onPress={feedback.isCorrect ? completePractice : retryCurrentSlot}
                style={({ pressed }) => [
                  styles.startButton,
                  !isFeedbackAudioComplete && styles.startButtonDisabled,
                  pressed && isFeedbackAudioComplete && styles.buttonPressed,
                ]}
              >
                <Text style={styles.startButtonText}>
                  {feedback.isCorrect ? KOREAN_TEXT.completeTitle : '정답 다시 누르기'}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {phase === 'complete' && false ? (
            <View style={styles.centerContent}>
              <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
              <Text style={styles.title}>{KOREAN_TEXT.completeTitle}</Text>
              <Text style={styles.description}>{KOREAN_TEXT.completeBody}</Text>
              <View style={styles.actionRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={restartPractice}
                  style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
                >
                  <Text style={styles.secondaryButtonText}>{KOREAN_TEXT.retry}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={returnToGame}
                  style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
                >
                  <Text style={styles.startButtonText}>{KOREAN_TEXT.goToGame}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
        </View>
      </GameLayout>
    </View>
  );
}
