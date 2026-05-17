import type { AudioPlayer, AudioSource } from 'expo-audio';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';

import magicHatBackImage from '@/assets/images/go-nogo/magic_hat_back.png';
import magicHatFrontImage from '@/assets/images/go-nogo/magic_hat_front.png';
import rabbitImage from '@/assets/images/go-nogo/rabbit_idle.png';
import skyImage from '@/assets/images/go-nogo/sky.png';
import wolfImage from '@/assets/images/go-nogo/wolf_idle.png';
import rabbitGuideAudio from '@/assets/sounds/practice/go-no-go/rabbit-guide.mp3';
import wolfGuideAudio from '@/assets/sounds/practice/go-no-go/wolf-guide.mp3';
import {
  PRACTICE_CORRECT_FEEDBACK_AUDIO,
  PRACTICE_CORRECT_FEEDBACK_TEXT,
  PRACTICE_WRONG_FEEDBACK_AUDIO,
  PRACTICE_WRONG_FEEDBACK_TEXT,
  playAudioSourceWithCompletion,
  stopAndRemoveAudioPlayer,
} from '@/src/shared/audio';
import { ImageMountGate } from '@/src/shared/ui';
import { GameLayout } from '@/src/widgets/game-layout';

import { styles } from './GoNoGoPracticeScreen.styles';
import type { GoNoGoStimulusType } from '../model/types';

type PracticePhase = 'stimulus' | 'feedback' | 'complete';

type PracticeFeedback = {
  isCorrect: boolean;
  message: string;
};

type PracticeTrial = {
  instruction: string;
  prompt: string;
  stimulusType: GoNoGoStimulusType;
  waitMs?: number;
};

const GO_NO_GO_GAME_ROUTE = '/games/attention/go-no-go' as Href;
const NOGO_WAIT_MS = 2200;
const WOLF_GUIDE_AUDIO: AudioSource = wolfGuideAudio;
const RABBIT_GUIDE_AUDIO: AudioSource = rabbitGuideAudio;
const GO_NO_GO_PLAY_GUIDE_TEXT = '늑대는 눌러요! 토끼는 기다려요!';

const PRACTICE_TRIALS: PracticeTrial[] = [
  {
    instruction: '\uB291\uB300\uAC00 \uBCF4\uC774\uBA74 \uBC14\uB85C \uB20C\uB7EC\uC694.',
    prompt: '\uB291\uB300\uB97C \uB20C\uB7EC\uBCF4\uC138\uC694.',
    stimulusType: 'GO',
  },
  {
    instruction: '\uD1A0\uB07C\uAC00 \uBCF4\uC774\uBA74 \uB204\uB974\uC9C0 \uC54A\uACE0 \uAE30\uB2E4\uB824\uC694.',
    prompt: '\uD1A0\uB07C\uB294 \uB204\uB974\uC9C0 \uB9D0\uACE0 \uAE30\uB2E4\uB824\uC694.',
    stimulusType: 'NOGO',
    waitMs: NOGO_WAIT_MS,
  },
];

const KOREAN_TEXT = {
  area: '\uC8FC\uC758\uB825',
  completeTitle: '\uC5F0\uC2B5 \uC644\uB8CC',
  finishPractice: '\uC5F0\uC2B5 \uB05D',
  goToGame: '\uC2E4\uC81C \uAC8C\uC784 \uD558\uAE30',
  practiceExit: '\uC2E4\uC81C \uAC8C\uC784\uC73C\uB85C \uAC08\uAE4C\uC694?',
  next: '\uB2E4\uC74C\uC73C\uB85C',
  retry: '\uB2E4\uC2DC \uD574\uBCFC\uAC8C\uC694',
} as const;

export function GoNoGoPracticeScreen() {
  const [phase, setPhase] = useState<PracticePhase>('stimulus');
  const [trialIndex, setTrialIndex] = useState(0);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [isFeedbackAudioComplete, setIsFeedbackAudioComplete] = useState(true);
  const [isPlayBackgroundReady, setIsPlayBackgroundReady] = useState(false);
  const [completedInstructionTrialIndex, setCompletedInstructionTrialIndex] = useState<number | null>(
    null,
  );
  const guideAudioPlayerRef = useRef<AudioPlayer | null>(null);
  const guideAudioSubscriptionRef = useRef<ReturnType<AudioPlayer['addListener']> | null>(null);
  const feedbackAudioPlayerRef = useRef<AudioPlayer | null>(null);
  const animalProgress = useMemo(() => new Animated.Value(0), []);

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

  const currentTrial = PRACTICE_TRIALS[trialIndex] ?? null;
  const currentGuideAudioSource =
    currentTrial?.stimulusType === 'GO'
      ? WOLF_GUIDE_AUDIO
      : currentTrial?.stimulusType === 'NOGO'
        ? RABBIT_GUIDE_AUDIO
        : null;
  const isInstructionComplete =
    currentGuideAudioSource == null || completedInstructionTrialIndex === trialIndex;
  const remainingCount =
    phase === 'complete' ? 0 : Math.max(PRACTICE_TRIALS.length - trialIndex, 0);
  const feedbackActionText =
    trialIndex + 1 >= PRACTICE_TRIALS.length ? KOREAN_TEXT.finishPractice : KOREAN_TEXT.next;

  useEffect(() => {
    if (phase !== 'stimulus' || !currentTrial || !isInstructionComplete) {
      animalProgress.setValue(0);
      return;
    }

    animalProgress.setValue(0);
    Animated.timing(animalProgress, {
      duration: 320,
      easing: Easing.out(Easing.cubic),
      toValue: 1,
      useNativeDriver: true,
    }).start();
  }, [animalProgress, currentTrial, isInstructionComplete, phase, trialIndex]);

  const animalTranslateY = animalProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [190, 0],
  });
  const animalScale = animalProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1],
  });
  const animalOpacity = animalProgress.interpolate({
    inputRange: [0, 0.2, 1],
    outputRange: [0, 1, 1],
  });

  const finishTrial = useCallback(() => {
    setIsFeedbackAudioComplete(false);
    setFeedback({ isCorrect: true, message: PRACTICE_CORRECT_FEEDBACK_TEXT });
    setPhase('feedback');
  }, []);

  const retryTrial = useCallback(() => {
    setFeedback(null);
    setCompletedInstructionTrialIndex(null);
    setIsFeedbackAudioComplete(true);
    setPhase('stimulus');
  }, []);

  const moveToNext = useCallback(() => {
    if (trialIndex + 1 >= PRACTICE_TRIALS.length) {
      setPhase('complete');
      return;
    }

    setTrialIndex((prevIndex) => prevIndex + 1);
    setFeedback(null);
    setCompletedInstructionTrialIndex(null);
    setIsFeedbackAudioComplete(true);
    setPhase('stimulus');
  }, [trialIndex]);

  const returnToGame = useCallback(() => {
    guideAudioSubscriptionRef.current?.remove();
    guideAudioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(guideAudioPlayerRef.current);
    guideAudioPlayerRef.current = null;
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;
    router.replace(GO_NO_GO_GAME_ROUTE);
  }, []);

  const handlePlayBackgroundReady = useCallback(() => {
    setIsPlayBackgroundReady(true);
  }, []);

  const restartPractice = useCallback(() => {
    setTrialIndex(0);
    setFeedback(null);
    setCompletedInstructionTrialIndex(null);
    setIsFeedbackAudioComplete(true);
    setPhase('stimulus');
  }, []);

  const handleStimulusPress = useCallback(() => {
    if (!currentTrial || phase !== 'stimulus' || !isInstructionComplete) {
      return;
    }

    if (currentTrial.stimulusType === 'GO') {
      finishTrial();
      return;
    }

    setIsFeedbackAudioComplete(false);
    setFeedback({ isCorrect: false, message: PRACTICE_WRONG_FEEDBACK_TEXT });
    setPhase('feedback');
  }, [currentTrial, finishTrial, isInstructionComplete, phase]);

  useEffect(() => {
    if (
      !currentTrial ||
      phase !== 'stimulus' ||
      !isInstructionComplete ||
      currentTrial.stimulusType !== 'NOGO'
    ) {
      return undefined;
    }

    const timeout = setTimeout(() => {
      finishTrial();
    }, currentTrial.waitMs ?? NOGO_WAIT_MS);

    return () => clearTimeout(timeout);
  }, [currentTrial, finishTrial, isInstructionComplete, phase]);

  useEffect(() => {
    if (
      phase !== 'feedback' ||
      feedback?.isCorrect !== true ||
      !isFeedbackAudioComplete
    ) {
      return undefined;
    }

    const timeout = setTimeout(() => {
      moveToNext();
    }, 200);

    return () => clearTimeout(timeout);
  }, [feedback?.isCorrect, isFeedbackAudioComplete, moveToNext, phase]);

  useEffect(() => {
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;

    if (phase !== 'feedback' || !feedback) {
      return undefined;
    }

    const { cleanup, player } = playAudioSourceWithCompletion(
      feedback.isCorrect ? PRACTICE_CORRECT_FEEDBACK_AUDIO : PRACTICE_WRONG_FEEDBACK_AUDIO,
      {
        onComplete: () => setIsFeedbackAudioComplete(true),
        warnLabel: 'go-no-go practice feedback audio',
      },
    );
    feedbackAudioPlayerRef.current = player;

    return () => {
      if (feedbackAudioPlayerRef.current === player) {
        feedbackAudioPlayerRef.current = null;
      }
      cleanup();
    };
  }, [feedback, phase]);

  useEffect(() => {
    guideAudioSubscriptionRef.current?.remove();
    guideAudioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(guideAudioPlayerRef.current);
    guideAudioPlayerRef.current = null;

    if (!currentTrial || phase !== 'stimulus') {
      return undefined;
    }

    if (!currentGuideAudioSource) {
      return undefined;
    }

    const { cleanup, player } = playAudioSourceWithCompletion(currentGuideAudioSource, {
      onComplete: () => {
        setCompletedInstructionTrialIndex(trialIndex);
      },
      warnLabel: 'go/no-go practice guide audio',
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
  }, [currentGuideAudioSource, currentTrial, phase, trialIndex]);

  return (
    <GameLayout
      activeGameId="go-no-go"
      areaId="attention"
      guideTextOverride={GO_NO_GO_PLAY_GUIDE_TEXT}
      immersivePlayArea
      isAttentionMonitoringActive={false}
      isStageBackgroundReady={phase === 'complete' || isPlayBackgroundReady}
      onPracticeExit={phase === 'complete' ? undefined : returnToGame}
      practiceExitLabel={KOREAN_TEXT.practiceExit}
      questionTimer={undefined}
      remainingQuestionCount={remainingCount}
      showTimer={false}
      softenChrome
      stageBackground={
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          onError={handlePlayBackgroundReady}
          onLoad={handlePlayBackgroundReady}
          priority="high"
          source={skyImage}
          style={styles.stageBackgroundImage}
          transition={0}
        />
      }
      stageOverlay={
        phase === 'feedback' && feedback ? (
          <View style={styles.modalOverlay}>
            <Image
              blurRadius={8}
              cachePolicy="memory-disk"
              contentFit="cover"
              pointerEvents="none"
              source={skyImage}
              style={styles.modalBlurBackground}
              transition={0}
            />
            <View pointerEvents="none" style={styles.modalTint} />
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
              {feedback.isCorrect ? (
                <Text style={styles.autoAdvanceText}>{feedbackActionText}</Text>
              ) : (
                <Pressable
                  disabled={!isFeedbackAudioComplete}
                  onPress={retryTrial}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    !isFeedbackAudioComplete && styles.stimulusButtonDisabled,
                    pressed && isFeedbackAudioComplete && styles.pressed,
                  ]}
                >
                  <Text style={styles.primaryButtonText}>{KOREAN_TEXT.retry}</Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : phase === 'complete' ? (
          <View style={styles.modalOverlay}>
            <Image
              blurRadius={8}
              cachePolicy="memory-disk"
              contentFit="cover"
              pointerEvents="none"
              source={skyImage}
              style={styles.modalBlurBackground}
              transition={0}
            />
            <View pointerEvents="none" style={styles.modalTint} />
            <View style={[styles.feedbackPanel, styles.correctPanel, styles.completePanel]}>
              <Text style={[styles.feedbackTitle, styles.correctText]}>
                {KOREAN_TEXT.completeTitle}
              </Text>
              <View style={styles.actionRow}>
                <Pressable
                  onPress={restartPractice}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    styles.completeSecondaryButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.secondaryButtonText}>{KOREAN_TEXT.retry}</Text>
                </Pressable>
                <Pressable
                  onPress={returnToGame}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    styles.completePrimaryButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.primaryButtonText}>{KOREAN_TEXT.goToGame}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : undefined
      }
      totalTimer={undefined}
    >
      <ImageMountGate source={skyImage} style={styles.container}>
        {phase === 'stimulus' && currentTrial ? (
          <View style={styles.gameStageWrap}>
            <Pressable
              disabled={!isInstructionComplete}
              onPress={handleStimulusPress}
              style={({ pressed }) => [
                styles.sceneButton,
                pressed && isInstructionComplete && styles.pressed,
              ]}
            >
              <View pointerEvents="none" style={styles.scene}>
                <Image contentFit="contain" source={magicHatBackImage} style={styles.hatBack} />

                <View style={styles.animalWindow}>
                  <Animated.View
                    style={[
                      styles.animalMotion,
                      {
                        opacity: animalOpacity,
                        transform: [
                          { translateY: animalTranslateY },
                          { scale: animalScale },
                        ],
                      },
                    ]}
                  >
                    <View style={!isInstructionComplete && styles.stimulusButtonDisabled}>
                      <Image
                        contentFit="contain"
                        source={currentTrial.stimulusType === 'GO' ? wolfImage : rabbitImage}
                        style={styles.animalImage}
                      />
                    </View>
                  </Animated.View>
                </View>

                <View style={styles.hatFrontClip}>
                  <Image contentFit="contain" source={magicHatFrontImage} style={styles.hatFrontImage} />
                </View>
              </View>
            </Pressable>
          </View>
        ) : null}

      </ImageMountGate>
    </GameLayout>
  );
}
