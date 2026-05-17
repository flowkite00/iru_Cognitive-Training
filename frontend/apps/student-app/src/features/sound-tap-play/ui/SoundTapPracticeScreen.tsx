import {
  createAudioPlayer,
  type AudioPlayer,
  type AudioSource,
} from 'expo-audio';
import { Image as ExpoImage } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';

import greenBalloonImage from '@/assets/images/n-back/green_ballroon.png';
import redBalloonImage from '@/assets/images/n-back/red_balloon.png';
import soundTapBackgroundImage from '@/assets/images/sound-tap/sound-tap-background.png';
import candyGuideAudio from '@/assets/sounds/practice/sound-tap/candy-guide.mp3';
import icecreamGuideAudio from '@/assets/sounds/practice/sound-tap/icecream-guide.mp3';
import targetBeepAudio from '@/assets/sounds/sound-tap/target-beep.wav';
import {
  PRACTICE_CORRECT_FEEDBACK_AUDIO,
  PRACTICE_CORRECT_FEEDBACK_TEXT,
  PRACTICE_WRONG_FEEDBACK_AUDIO,
  PRACTICE_WRONG_FEEDBACK_TEXT,
  playAudioSourceWithCompletion,
  stopAndRemoveAudioPlayer,
} from '@/src/shared/audio';
import { PracticeCompletionOverlay } from '@/src/shared/ui';
import { GameLayout } from '@/src/widgets/game-layout';

import { soundTapSharedStyles as styles } from './SoundTapShared.styles';

type PracticePhase = 'question' | 'feedback' | 'complete';
type PracticeKind = 'candy' | 'icecream';

type PracticeTrial = {
  correctAudio: AudioSource;
  correctMessage: string;
  guideAudio: AudioSource;
  image: ImageSourcePropType;
  kind: PracticeKind;
  prompt: string;
  title: string;
  wrongAudio: AudioSource;
  wrongMessage: string;
};

type PracticeFeedback = {
  audio: AudioSource;
  isCorrect: boolean;
  message: string;
};

const SOUND_TAP_GAME_ROUTE = '/games/attention/sound-tap' as Href;
const ICECREAM_WAIT_MS = 2200;

const PRACTICE_TRIALS: PracticeTrial[] = [
  {
    correctAudio: PRACTICE_CORRECT_FEEDBACK_AUDIO,
    correctMessage: '맞았어요. 소리가 났을 때 사탕을 잘 눌렀어요.',
    guideAudio: candyGuideAudio,
    image: redBalloonImage,
    kind: 'candy',
    prompt: '소리가 나면 사탕을 눌러보세요.',
    title: '사탕',
    wrongAudio: PRACTICE_WRONG_FEEDBACK_AUDIO,
    wrongMessage: '소리가 나면 사탕을 눌러야 해요. 다시 해볼게요.',
  },
  {
    correctAudio: PRACTICE_CORRECT_FEEDBACK_AUDIO,
    correctMessage: '맞았어요. 아이스크림을 누르지 않고 잘 기다렸어요.',
    guideAudio: icecreamGuideAudio,
    image: greenBalloonImage,
    kind: 'icecream',
    prompt: '아이스크림이 보이면 누르지 말고 기다려보세요.',
    title: '아이스크림',
    wrongAudio: PRACTICE_WRONG_FEEDBACK_AUDIO,
    wrongMessage: '아이스크림은 누르지 않아야 해요. 다시 해볼게요.',
  },
];

export function SoundTapPracticeScreen() {
  const [phase, setPhase] = useState<PracticePhase>('question');
  const [trialIndex, setTrialIndex] = useState(0);
  const [completedInstructionTrialIndex, setCompletedInstructionTrialIndex] = useState<
    number | null
  >(null);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [isFeedbackAudioComplete, setIsFeedbackAudioComplete] = useState(true);
  const [isPlayBackgroundReady, setIsPlayBackgroundReady] = useState(false);
  const instructionAudioPlayerRef = useRef<AudioPlayer | null>(null);
  const instructionAudioSubscriptionRef = useRef<ReturnType<AudioPlayer['addListener']> | null>(
    null,
  );
  const feedbackAudioPlayerRef = useRef<AudioPlayer | null>(null);
  const targetBeepPlayerRef = useRef<AudioPlayer | null>(null);
  const playedSignalTrialIndexRef = useRef<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      return () => {
        instructionAudioSubscriptionRef.current?.remove();
        instructionAudioSubscriptionRef.current = null;
        stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
        instructionAudioPlayerRef.current = null;
        stopAndRemoveAudioPlayer(targetBeepPlayerRef.current);
        targetBeepPlayerRef.current = null;
        stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
        feedbackAudioPlayerRef.current = null;
      };
    }, []),
  );

  const currentTrial = PRACTICE_TRIALS[trialIndex] ?? null;
  const isInstructionComplete =
    currentTrial?.guideAudio == null || completedInstructionTrialIndex === trialIndex;
  const remainingCount =
    phase === 'complete' ? 0 : Math.max(PRACTICE_TRIALS.length - trialIndex, 0);
  const isLastTrial = trialIndex + 1 >= PRACTICE_TRIALS.length;
  const shouldShowPlayBackground = phase === 'question' || phase === 'feedback';

  const stopPracticeAudio = useCallback(() => {
    instructionAudioSubscriptionRef.current?.remove();
    instructionAudioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;
    stopAndRemoveAudioPlayer(targetBeepPlayerRef.current);
    targetBeepPlayerRef.current = null;
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;
  }, []);

  const returnToGame = useCallback(() => {
    stopPracticeAudio();
    router.replace(SOUND_TAP_GAME_ROUTE);
  }, [stopPracticeAudio]);
  const handlePlayBackgroundReady = useCallback(() => {
    setIsPlayBackgroundReady(true);
  }, []);

  const showFeedback = useCallback((nextFeedback: PracticeFeedback) => {
    setIsFeedbackAudioComplete(false);
    setFeedback(nextFeedback);
    setPhase('feedback');
  }, []);

  const retryTrial = useCallback(() => {
    setFeedback(null);
    setIsFeedbackAudioComplete(true);
    setCompletedInstructionTrialIndex(null);
    playedSignalTrialIndexRef.current = null;
    setPhase('question');
  }, []);

  const restartPractice = useCallback(() => {
    setTrialIndex(0);
    setFeedback(null);
    setIsFeedbackAudioComplete(true);
    setCompletedInstructionTrialIndex(null);
    playedSignalTrialIndexRef.current = null;
    setPhase('question');
  }, []);

  const moveToNextTrial = useCallback(() => {
    if (isLastTrial) {
      setFeedback(null);
      setPhase('complete');
      return;
    }

    setTrialIndex((currentIndex) => currentIndex + 1);
    setFeedback(null);
    setIsFeedbackAudioComplete(true);
    setCompletedInstructionTrialIndex(null);
    playedSignalTrialIndexRef.current = null;
    setPhase('question');
  }, [isLastTrial]);

  const handleTap = useCallback(() => {
    if (phase !== 'question' || !currentTrial || !isInstructionComplete) {
      return;
    }

    if (currentTrial.kind === 'candy') {
      showFeedback({
        audio: currentTrial.correctAudio,
        isCorrect: true,
        message: PRACTICE_CORRECT_FEEDBACK_TEXT,
      });
      return;
    }

    showFeedback({
      audio: currentTrial.wrongAudio,
      isCorrect: false,
      message: PRACTICE_WRONG_FEEDBACK_TEXT,
    });
  }, [currentTrial, isInstructionComplete, phase, showFeedback]);

  useEffect(() => {
    instructionAudioSubscriptionRef.current?.remove();
    instructionAudioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;

    if (phase !== 'question' || !currentTrial?.guideAudio) {
      return undefined;
    }

    const { cleanup, player } = playAudioSourceWithCompletion(currentTrial.guideAudio, {
      onComplete: () => {
        setCompletedInstructionTrialIndex(trialIndex);
      },
      warnLabel: 'sound tap practice guide audio',
    });
    instructionAudioPlayerRef.current = player;

    return () => {
      instructionAudioSubscriptionRef.current?.remove();
      instructionAudioSubscriptionRef.current = null;
      if (instructionAudioPlayerRef.current === player) {
        instructionAudioPlayerRef.current = null;
      }
      cleanup();
    };
  }, [currentTrial, phase, trialIndex]);

  useEffect(() => {
    if (
      phase !== 'question' ||
      !currentTrial ||
      currentTrial.kind !== 'candy' ||
      !isInstructionComplete ||
      playedSignalTrialIndexRef.current === trialIndex
    ) {
      return undefined;
    }

    playedSignalTrialIndexRef.current = trialIndex;
    const player = createAudioPlayer(targetBeepAudio, {
      keepAudioSessionActive: true,
      updateInterval: 250,
    });
    targetBeepPlayerRef.current = player;
    player.play();

    return () => {
      if (targetBeepPlayerRef.current === player) {
        targetBeepPlayerRef.current = null;
      }
      stopAndRemoveAudioPlayer(player);
    };
  }, [currentTrial, isInstructionComplete, phase, trialIndex]);

  useEffect(() => {
    if (
      phase !== 'question' ||
      !currentTrial ||
      currentTrial.kind !== 'icecream' ||
      !isInstructionComplete
    ) {
      return undefined;
    }

    const timeout = setTimeout(() => {
      showFeedback({
        audio: currentTrial.correctAudio,
        isCorrect: true,
        message: PRACTICE_CORRECT_FEEDBACK_TEXT,
      });
    }, ICECREAM_WAIT_MS);

    return () => clearTimeout(timeout);
  }, [currentTrial, isInstructionComplete, phase, showFeedback]);

  useEffect(() => {
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;

    if (phase !== 'feedback' || !feedback?.audio) {
      return undefined;
    }

    const { cleanup, player } = playAudioSourceWithCompletion(feedback.audio, {
      onComplete: () => setIsFeedbackAudioComplete(true),
      warnLabel: 'sound tap practice feedback audio',
    });
    feedbackAudioPlayerRef.current = player;

    return () => {
      if (feedbackAudioPlayerRef.current === player) {
        feedbackAudioPlayerRef.current = null;
      }
      cleanup();
    };
  }, [feedback?.audio, phase]);

  return (
    <GameLayout
      activeGameId="sound-tap"
      areaId="attention"
      isAttentionMonitoringActive={false}
      isAreaComplete={false}
      immersivePlayArea={shouldShowPlayBackground}
      isStageBackgroundReady={!shouldShowPlayBackground || isPlayBackgroundReady}
      onPracticeExit={phase === 'complete' ? undefined : returnToGame}
      practiceExitLabel="게임으로 돌아가기"
      questionTimer={undefined}
      remainingQuestionCount={remainingCount}
      showTimer={false}
      softenChrome
      stageBackground={
        shouldShowPlayBackground ? (
          <ExpoImage
            cachePolicy="memory-disk"
            contentFit="cover"
            onError={handlePlayBackgroundReady}
            onLoad={handlePlayBackgroundReady}
            priority="high"
            source={soundTapBackgroundImage}
            style={styles.backgroundImage}
            transition={0}
          />
        ) : undefined
      }
      stageOverlay={
        phase === 'complete' ? (
          <PracticeCompletionOverlay
            backgroundSource={soundTapBackgroundImage}
            onRetry={restartPractice}
            onReturnToGame={returnToGame}
            retryLabel="다시 해보기"
            returnToGameLabel="게임으로 돌아가기"
            title="연습 완료"
          />
        ) : undefined
      }
      totalTimer={undefined}
    >
      <Pressable
        disabled={phase !== 'question' || !isInstructionComplete}
        onPress={handleTap}
        style={({ pressed }) => [
          styles.container,
          pressed && isInstructionComplete && styles.fieldPressed,
        ]}
      >
        {phase === 'question' || phase === 'feedback' ? (
          <View style={styles.backgroundLayer}>
        {phase === 'question' && currentTrial ? (
          <View style={styles.playField}>
            {isInstructionComplete ? (
              <Image
                resizeMode="contain"
                source={currentTrial.image}
                style={[styles.signalImage, { left: '26%', top: '24%' }]}
              />
            ) : (
              <View style={styles.readyDot} />
            )}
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
                {feedback.isCorrect
                  ? PRACTICE_CORRECT_FEEDBACK_TEXT
                  : PRACTICE_WRONG_FEEDBACK_TEXT}
              </Text>
              <Text style={styles.feedbackMessage}>{feedback.message}</Text>
              <Pressable
                disabled={!isFeedbackAudioComplete}
                onPress={feedback.isCorrect ? moveToNextTrial : retryTrial}
                style={({ pressed }) => [
                  styles.startButton,
                  !isFeedbackAudioComplete && styles.startButtonDisabled,
                  pressed && isFeedbackAudioComplete && styles.buttonPressed,
                ]}
              >
                <Text style={styles.startButtonText}>
                  {feedback.isCorrect
                    ? isLastTrial
                      ? '연습 완료'
                      : '다음 문제'
                    : '다시 해보기'}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
          </View>
        ) : null}

        {phase === 'complete' && false ? (
          <View style={styles.centerContent}>
            <Text style={styles.areaText}>주의력</Text>
            <Text style={styles.title}>연습 완료</Text>
            <Text style={styles.description}>
              소리가 날 때 사탕을 누르고, 아이스크림은 기다리는 연습을 마쳤어요.
            </Text>
            <View style={styles.actionRow}>
              <Pressable
                onPress={restartPractice}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.secondaryButtonText}>다시 해보기</Text>
              </Pressable>
              <Pressable
                onPress={returnToGame}
                style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.startButtonText}>게임으로 돌아가기</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </Pressable>
    </GameLayout>
  );
}
