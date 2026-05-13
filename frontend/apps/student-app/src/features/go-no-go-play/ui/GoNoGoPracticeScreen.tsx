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
import { Animated, Easing, Pressable, Text, View } from 'react-native';

import grassStageImage from '@/assets/images/go-nogo/grass_stage.png';
import magicHatBackImage from '@/assets/images/go-nogo/magic_hat_back.png';
import magicHatFrontImage from '@/assets/images/go-nogo/magic_hat_front.png';
import rabbitImage from '@/assets/images/go-nogo/rabbit_idle.png';
import skyImage from '@/assets/images/go-nogo/sky.png';
import wolfImage from '@/assets/images/go-nogo/wolf_idle.png';
import rabbitGuideAudio from '@/assets/sounds/practice/go-no-go/rabbit-guide.mp3';
import wolfGuideAudio from '@/assets/sounds/practice/go-no-go/wolf-guide.mp3';
import { stopAndRemoveAudioPlayer } from '@/src/shared/audio';
import { keepKoreanWordsTogether } from '@/src/shared/text/koreanLineBreak';
import { GameLayout } from '@/src/widgets/game-layout';

import { styles } from './GoNoGoPracticeScreen.styles';
import type { GoNoGoStimulusType } from '../model/types';

type PracticePhase = 'stimulus' | 'feedback' | 'complete';

type PracticeFeedback = {
  isCorrect: boolean;
  message: string;
};

type PracticeTrial = {
  failureMessage?: string;
  instruction: string;
  prompt: string;
  stimulusType: GoNoGoStimulusType;
  successMessage: string;
  waitMs?: number;
};

const GO_NO_GO_GAME_ROUTE = '/games/attention/go-no-go' as Href;
const NOGO_WAIT_MS = 2200;
const WOLF_GUIDE_AUDIO: AudioSource = wolfGuideAudio;
const RABBIT_GUIDE_AUDIO: AudioSource = rabbitGuideAudio;

const PRACTICE_TRIALS: PracticeTrial[] = [
  {
    failureMessage: '늑대가 보이면 눌러요. 다시 해볼까요?',
    instruction: '늑대가 보이면 바로 눌러요.',
    prompt: '늑대를 눌러보세요.',
    stimulusType: 'GO',
    successMessage: '좋아요! 늑대를 눌렀어요.',
  },
  {
    instruction: '토끼가 보이면 누르지 않고 기다려요.',
    prompt: '토끼는 누르지 말고 기다려요.',
    stimulusType: 'NOGO',
    successMessage: '잘했어요! 토끼를 기다렸어요.',
    waitMs: NOGO_WAIT_MS,
  },
];

const KOREAN_TEXT = {
  area: '주의력',
  completeBody: '이제 진짜 게임을 시작할 준비가 됐어요.',
  completeTitle: '연습 끝!',
  goToGame: '게임으로 돌아가기',
  next: '다음 연습',
  retry: '다시 해보기',
  wrongNoGo: '토끼는 누르지 않아요. 다시 한 번 기다려볼까요?',
} as const;

export function GoNoGoPracticeScreen() {
  const [phase, setPhase] = useState<PracticePhase>('stimulus');
  const [trialIndex, setTrialIndex] = useState(0);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [completedInstructionTrialIndex, setCompletedInstructionTrialIndex] = useState<number | null>(
    null,
  );
  const guideAudioPlayerRef = useRef<AudioPlayer | null>(null);
  const guideAudioSubscriptionRef = useRef<ReturnType<AudioPlayer['addListener']> | null>(null);
  const animalProgress = useMemo(() => new Animated.Value(0), []);

  useFocusEffect(
    useCallback(() => {
      return () => {
        guideAudioSubscriptionRef.current?.remove();
        guideAudioSubscriptionRef.current = null;
        stopAndRemoveAudioPlayer(guideAudioPlayerRef.current);
        guideAudioPlayerRef.current = null;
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
  const showPracticeStage = phase !== 'complete';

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

  const finishTrial = useCallback((message: string) => {
    setFeedback({ isCorrect: true, message });
    setPhase('feedback');
  }, []);

  const retryTrial = useCallback(() => {
    setFeedback(null);
    setCompletedInstructionTrialIndex(null);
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
    setPhase('stimulus');
  }, [trialIndex]);

  const returnToGame = useCallback(() => {
    guideAudioSubscriptionRef.current?.remove();
    guideAudioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(guideAudioPlayerRef.current);
    guideAudioPlayerRef.current = null;
    router.replace(GO_NO_GO_GAME_ROUTE);
  }, []);

  const restartPractice = useCallback(() => {
    setTrialIndex(0);
    setFeedback(null);
    setCompletedInstructionTrialIndex(null);
    setPhase('stimulus');
  }, []);

  const handleStimulusPress = useCallback(() => {
    if (!currentTrial || phase !== 'stimulus' || !isInstructionComplete) {
      return;
    }

    if (currentTrial.stimulusType === 'GO') {
      finishTrial(currentTrial.successMessage);
      return;
    }

    setFeedback({ isCorrect: false, message: KOREAN_TEXT.wrongNoGo });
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
      finishTrial(currentTrial.successMessage);
    }, currentTrial.waitMs ?? NOGO_WAIT_MS);

    return () => clearTimeout(timeout);
  }, [currentTrial, finishTrial, isInstructionComplete, phase]);

  useEffect(() => {
    if (phase !== 'feedback' || feedback?.isCorrect !== true) {
      return undefined;
    }

    const timeout = setTimeout(() => {
      moveToNext();
    }, 900);

    return () => clearTimeout(timeout);
  }, [feedback?.isCorrect, moveToNext, phase]);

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

    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    });

    const player = createAudioPlayer(currentGuideAudioSource, {
      keepAudioSessionActive: true,
      updateInterval: 250,
    });
    let hasCompletedInstruction = false;
    const completeInstruction = () => {
      if (hasCompletedInstruction) {
        return;
      }

      hasCompletedInstruction = true;
      guideAudioSubscriptionRef.current?.remove();
      guideAudioSubscriptionRef.current = null;
      setCompletedInstructionTrialIndex(trialIndex);
    };

    guideAudioSubscriptionRef.current = player.addListener(
      'playbackStatusUpdate',
      (status: AudioStatus) => {
        if (
          status.didJustFinish ||
          (status.duration > 0 && status.currentTime >= status.duration)
        ) {
          completeInstruction();
        }
      },
    );
    guideAudioPlayerRef.current = player;
    player.play();

    return () => {
      guideAudioSubscriptionRef.current?.remove();
      guideAudioSubscriptionRef.current = null;
      if (guideAudioPlayerRef.current === player) {
        guideAudioPlayerRef.current = null;
      }
      stopAndRemoveAudioPlayer(player);
    };
  }, [currentGuideAudioSource, currentTrial, phase, trialIndex]);

  return (
    <GameLayout
      activeGameId="go-no-go"
      areaId="attention"
      isAttentionMonitoringActive={false}
      onPracticeExit={phase === 'complete' ? undefined : returnToGame}
      practiceExitLabel="게임으로 가기"
      questionTimer={undefined}
      remainingQuestionCount={remainingCount}
      showTimer={false}
      softenChrome
      totalTimer={undefined}
    >
      <View style={styles.container}>
        {showPracticeStage ? (
          <Image contentFit="cover" source={skyImage} style={styles.skyBackground} />
        ) : null}

        {phase === 'complete' ? (
          <View style={styles.centerContent}>
            <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
            <Text style={styles.title}>{KOREAN_TEXT.completeTitle}</Text>
            <Text style={styles.description}>{KOREAN_TEXT.completeBody}</Text>
            <View style={styles.actionRow}>
              <Pressable
                onPress={restartPractice}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
              >
                <Text style={styles.secondaryButtonText}>{KOREAN_TEXT.retry}</Text>
              </Pressable>
              <Pressable
                onPress={returnToGame}
                style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
              >
                <Text style={styles.primaryButtonText}>{KOREAN_TEXT.goToGame}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {phase === 'stimulus' && currentTrial ? (
          <View style={styles.practiceStageContent}>
            <Text style={styles.promptText}>{keepKoreanWordsTogether(currentTrial.prompt)}</Text>
            <Pressable
              disabled={!isInstructionComplete}
              onPress={handleStimulusPress}
              style={({ pressed }) => [
                styles.sceneButton,
                pressed && isInstructionComplete && styles.pressed,
              ]}
            >
              <View pointerEvents="none" style={styles.scene}>
                <Image contentFit="contain" source={grassStageImage} style={styles.grassStage} />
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

        {phase === 'feedback' && feedback ? (
          <View style={styles.centerContent}>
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
                {feedback.isCorrect ? '정답!' : '괜찮아요'}
              </Text>
              <Text style={styles.feedbackMessage}>{feedback.message}</Text>
              {feedback.isCorrect ? (
                <Text style={styles.autoAdvanceText}>
                  {trialIndex + 1 >= PRACTICE_TRIALS.length
                    ? KOREAN_TEXT.completeTitle
                    : KOREAN_TEXT.next}
                </Text>
              ) : (
                <Pressable
                  onPress={retryTrial}
                  style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                >
                  <Text style={styles.primaryButtonText}>{KOREAN_TEXT.retry}</Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : null}
      </View>
    </GameLayout>
  );
}
