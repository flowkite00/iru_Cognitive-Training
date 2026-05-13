import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioSource,
  type AudioStatus,
} from 'expo-audio';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  ImageBackground,
  Pressable,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';

import churrosImage from '@/assets/images/n-back/churros.png';
import popcornImage from '@/assets/images/n-back/popcorn.png';
import snackBoothBackgroundImage from '@/assets/images/n-back/snack-booth-background.png';
import oneBackRememberAudio from '@/assets/sounds/practice/n-back/one-back-remember.mp3';
import oneBackTargetAudio from '@/assets/sounds/practice/n-back/one-back-target.mp3';
import twoBackCompareAudio from '@/assets/sounds/practice/n-back/two-back-compare.mp3';
import twoBackTargetAudio from '@/assets/sounds/practice/n-back/two-back-target.mp3';
import { getBackendTrainingGameLevels } from '@/src/features/session-flow/model/store';
import { stopAndRemoveAudioPlayer } from '@/src/shared/audio';
import { keepKoreanWordsTogether } from '@/src/shared/text/koreanLineBreak';
import { GameLayout } from '@/src/widgets/game-layout';

import { styles } from './NBackPracticeScreen.styles';
import { getNBackGuideBackLevel, toNBackDifficultyLevel } from '../model/difficulty';
import type { NBackDifficultyLevel } from '../model/types';

type PracticePhase = 'show' | 'feedback' | 'complete';

type PracticeFeedback = {
  isCorrect: boolean;
  message: string;
};

type PracticeTrial = {
  backLevel: 1 | 2;
  image: ImageSourcePropType;
  instructionAudio: AudioSource | null;
  isTarget: boolean;
  label: string;
  prompt: string;
  sectionTitle: string;
  successMessage: string;
  wrongEarlyMessage: string;
  wrongMissMessage: string;
};

const N_BACK_GAME_ROUTE = '/games/memory/n-back' as Href;
const AUTO_ADVANCE_MS = 1300;
const FIRST_SNACK_REMEMBER_AUDIO: AudioSource = oneBackRememberAudio;
const ONE_BACK_TARGET_AUDIO: AudioSource = oneBackTargetAudio;
const TWO_BACK_COMPARE_AUDIO: AudioSource = twoBackCompareAudio;
const TWO_BACK_TARGET_AUDIO: AudioSource = twoBackTargetAudio;

const PRACTICE_TRIALS: PracticeTrial[] = [
  {
    backLevel: 1,
    image: churrosImage,
    instructionAudio: FIRST_SNACK_REMEMBER_AUDIO,
    isTarget: false,
    label: '1-BACK 연습: 첫 번째 간식',
    prompt: '첫 번째 간식은 기억만 해요.',
    sectionTitle: '1-BACK',
    successMessage: '',
    wrongEarlyMessage: '아직 비교할 바로 전 간식이 없어요. 기억하고 기다려요.',
    wrongMissMessage: '',
  },
  {
    backLevel: 1,
    image: churrosImage,
    instructionAudio: ONE_BACK_TARGET_AUDIO,
    isTarget: true,
    label: '1-BACK 연습: 지금 간식',
    prompt: '바로 전 간식과 같아요. 눌러보세요.',
    sectionTitle: '1-BACK',
    successMessage: '맞았어요! 지금 간식은 바로 전 간식과 같아요.',
    wrongEarlyMessage: '',
    wrongMissMessage: '바로 전 간식과 같으면 눌러요. 다시 해볼까요?',
  },
  {
    backLevel: 2,
    image: churrosImage,
    instructionAudio: TWO_BACK_COMPARE_AUDIO,
    isTarget: false,
    label: '2-BACK 연습: 첫 번째 간식',
    prompt: '첫 번째 간식을 기억해요.',
    sectionTitle: '2-BACK',
    successMessage: '',
    wrongEarlyMessage: '아직 두 칸 전 간식과 비교할 차례가 아니에요.',
    wrongMissMessage: '',
  },
  {
    backLevel: 2,
    image: popcornImage,
    instructionAudio: null,
    isTarget: false,
    label: '2-BACK 연습: 두 번째 간식',
    prompt: '두 번째 간식도 기억해요.',
    sectionTitle: '2-BACK',
    successMessage: '',
    wrongEarlyMessage: '아직은 누르지 않아요. 두 칸 전 간식을 기억해요.',
    wrongMissMessage: '',
  },
  {
    backLevel: 2,
    image: churrosImage,
    instructionAudio: TWO_BACK_TARGET_AUDIO,
    isTarget: true,
    label: '2-BACK 연습: 지금 간식',
    prompt: '두 칸 전 간식과 같아요. 눌러보세요.',
    sectionTitle: '2-BACK',
    successMessage: '맞았어요! 지금 간식은 두 칸 전 간식과 같아요.',
    wrongEarlyMessage: '',
    wrongMissMessage: '두 칸 전 간식과 같으면 눌러요. 다시 해볼까요?',
  },
];

const KOREAN_TEXT = {
  oneBackCompleteBody: '1-BACK 연습을 마쳤어요.',
  twoBackCompleteBody: '2-BACK 연습을 마쳤어요.',
  area: '기억력',
  completeBody: '1-BACK과 2-BACK을 모두 연습했어요.',
  completeTitle: '연습 끝!',
  goToGame: '게임으로 돌아가기',
  retry: '다시 해보기',
} as const;

function parseDebugDifficultyLevel(value: unknown): NBackDifficultyLevel | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  const numericValue =
    typeof candidate === 'string' && candidate.length > 0 ? Number(candidate) : candidate;

  return toNBackDifficultyLevel(numericValue);
}

function readAssignedNBackDifficultyLevel(): NBackDifficultyLevel {
  const firstLevel = getBackendTrainingGameLevels('memory')[0];

  if (!firstLevel) {
    return 1;
  }

  const payload = isRecord(firstLevel.payload) ? firstLevel.payload : null;

  return (
    toNBackDifficultyLevel(payload?.difficultyLevel) ??
    toNBackDifficultyLevel(firstLevel.difficultyLevel) ??
    1
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function NBackPracticeScreen() {
  const searchParams = useLocalSearchParams();
  const backendDifficultyLevel = useMemo(() => readAssignedNBackDifficultyLevel(), []);
  const [debugDifficultyLevel, setDebugDifficultyLevel] = useState<NBackDifficultyLevel | null>(
    () => parseDebugDifficultyLevel(
      searchParams.difficultyLevel ?? searchParams.debugDifficultyLevel,
    ),
  );
  const [phase, setPhase] = useState<PracticePhase>('show');
  const [trialIndex, setTrialIndex] = useState(0);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [completedInstructionTrialIndex, setCompletedInstructionTrialIndex] = useState<number | null>(
    null,
  );
  const instructionAudioPlayerRef = useRef<AudioPlayer | null>(null);
  const instructionAudioSubscriptionRef = useRef<ReturnType<AudioPlayer['addListener']> | null>(
    null,
  );
  const [snackProgress] = useState(() => new Animated.Value(0));
  const selectedDifficultyLevel = debugDifficultyLevel ?? backendDifficultyLevel;
  const practiceBackLevel = getNBackGuideBackLevel(selectedDifficultyLevel);
  const practiceTrials = useMemo(
    () => PRACTICE_TRIALS.filter((trial) => trial.backLevel === practiceBackLevel),
    [practiceBackLevel],
  );

  useFocusEffect(
    useCallback(() => {
      return () => {
        instructionAudioSubscriptionRef.current?.remove();
        instructionAudioSubscriptionRef.current = null;
        stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
        instructionAudioPlayerRef.current = null;
      };
    }, []),
  );

  const currentTrial = practiceTrials[trialIndex] ?? null;
  const isInstructionComplete =
    currentTrial?.instructionAudio == null || completedInstructionTrialIndex === trialIndex;
  const remainingQuestionCount =
    phase === 'complete' ? 0 : Math.max(practiceTrials.length - trialIndex, 0);

  useEffect(() => {
    if (phase !== 'show' || !currentTrial || !isInstructionComplete) {
      snackProgress.setValue(0);
      return;
    }

    snackProgress.setValue(0);
    Animated.spring(snackProgress, {
      damping: 8,
      mass: 0.8,
      stiffness: 220,
      toValue: 1,
      useNativeDriver: true,
    }).start();
  }, [currentTrial, isInstructionComplete, phase, snackProgress, trialIndex]);

  const snackAnimatedScale = snackProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.82, 1],
  });
  const snackAnimatedOpacity = snackProgress.interpolate({
    inputRange: [0, 0.25, 1],
    outputRange: [0, 1, 1],
  });

  const returnToGame = useCallback(() => {
    instructionAudioSubscriptionRef.current?.remove();
    instructionAudioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;
    router.replace(N_BACK_GAME_ROUTE);
  }, []);

  const restartPractice = useCallback(() => {
    setTrialIndex(0);
    setFeedback(null);
    setCompletedInstructionTrialIndex(null);
    setPhase('show');
  }, []);

  const moveToNextTrial = useCallback(() => {
    if (trialIndex + 1 >= practiceTrials.length) {
      setPhase('complete');
      return;
    }

    setTrialIndex((prevIndex) => prevIndex + 1);
    setFeedback(null);
    setCompletedInstructionTrialIndex(null);
    setPhase('show');
  }, [practiceTrials.length, trialIndex]);

  const retryCurrentTrial = useCallback(() => {
    setFeedback(null);
    setCompletedInstructionTrialIndex(null);
    setPhase('show');
  }, []);

  const selectDebugDifficultyLevel = useCallback((difficultyLevel: NBackDifficultyLevel) => {
    setDebugDifficultyLevel(difficultyLevel);
    setTrialIndex(0);
    setFeedback(null);
    setCompletedInstructionTrialIndex(null);
    setPhase('show');
  }, []);

  const handleSnackPress = useCallback(() => {
    if (phase !== 'show' || !currentTrial || !isInstructionComplete) {
      return;
    }

    if (currentTrial.isTarget) {
      setFeedback({ isCorrect: true, message: currentTrial.successMessage });
      setPhase('feedback');
      return;
    }

    setFeedback({ isCorrect: false, message: currentTrial.wrongEarlyMessage });
    setPhase('feedback');
  }, [currentTrial, isInstructionComplete, phase]);

  useEffect(() => {
    if (phase !== 'show' || !currentTrial || !isInstructionComplete || currentTrial.isTarget) {
      return undefined;
    }

    const timeout = setTimeout(() => {
      moveToNextTrial();
    }, AUTO_ADVANCE_MS);

    return () => clearTimeout(timeout);
  }, [currentTrial, isInstructionComplete, moveToNextTrial, phase]);

  useEffect(() => {
    if (phase !== 'feedback' || feedback?.isCorrect !== true) {
      return undefined;
    }

    const timeout = setTimeout(() => {
      moveToNextTrial();
    }, 1000);

    return () => clearTimeout(timeout);
  }, [feedback?.isCorrect, moveToNextTrial, phase]);

  useEffect(() => {
    instructionAudioSubscriptionRef.current?.remove();
    instructionAudioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;

    if (phase !== 'show' || !currentTrial || !currentTrial.instructionAudio) {
      return undefined;
    }

    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    });

    const player = createAudioPlayer(currentTrial.instructionAudio, {
      keepAudioSessionActive: true,
      updateInterval: 250,
    });
    let hasCompletedInstruction = false;
    const completeInstruction = () => {
      if (hasCompletedInstruction) {
        return;
      }

      hasCompletedInstruction = true;
      instructionAudioSubscriptionRef.current?.remove();
      instructionAudioSubscriptionRef.current = null;
      setCompletedInstructionTrialIndex(trialIndex);
    };

    instructionAudioSubscriptionRef.current = player.addListener(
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
    instructionAudioPlayerRef.current = player;
    player.play();

    return () => {
      instructionAudioSubscriptionRef.current?.remove();
      instructionAudioSubscriptionRef.current = null;
      if (instructionAudioPlayerRef.current === player) {
        instructionAudioPlayerRef.current = null;
      }
      stopAndRemoveAudioPlayer(player);
    };
  }, [currentTrial, phase, trialIndex]);

  return (
    <GameLayout
      activeGameId="n-back"
      areaId="memory"
      isAttentionMonitoringActive={false}
      onPracticeExit={phase === 'complete' ? undefined : returnToGame}
      practiceExitLabel="게임으로 가기"
      questionTimer={undefined}
      remainingQuestionCount={remainingQuestionCount}
      showTimer={false}
      skin="attention"
      softenChrome
      totalTimer={undefined}
    >
      <ImageBackground
        imageStyle={styles.backgroundImage}
        resizeMode="cover"
        source={snackBoothBackgroundImage}
        style={styles.container}
      >
        {__DEV__ ? (
          <DebugDifficultySelector
            selectedDifficultyLevel={selectedDifficultyLevel}
            sourceDifficultyLevel={debugDifficultyLevel}
            onSelect={selectDebugDifficultyLevel}
          />
        ) : null}

        {phase === 'show' && currentTrial ? (
          <View style={styles.playContainer}>
            <View style={styles.practiceInstructionBlock}>
              <Text style={styles.backBadge}>
                {keepKoreanWordsTogether(currentTrial.sectionTitle)}
              </Text>
              <Text style={styles.promptText}>{keepKoreanWordsTogether(currentTrial.prompt)}</Text>
            </View>
            <Pressable
              disabled={!isInstructionComplete}
              onPress={handleSnackPress}
              style={({ pressed }) => [
                styles.snackButton,
                pressed && isInstructionComplete && styles.buttonPressed,
              ]}
            >
              <Animated.Image
                resizeMode="contain"
                source={currentTrial.image}
                style={[
                  styles.snackImage,
                  !isInstructionComplete && styles.snackButtonDisabled,
                  {
                    opacity: snackAnimatedOpacity,
                    transform: [{ scale: snackAnimatedScale }],
                  },
                ]}
              />
            </Pressable>
          </View>
        ) : null}

        {phase === 'feedback' && feedback ? (
          <View style={styles.playContainer}>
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
                <Text style={styles.autoAdvanceText}>다음으로</Text>
              ) : (
                <Pressable
                  onPress={retryCurrentTrial}
                  style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
                >
                  <Text style={styles.startButtonText}>{KOREAN_TEXT.retry}</Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : null}

        {phase === 'complete' ? (
          <View style={styles.playContainer}>
            <Text style={styles.introAreaText}>{KOREAN_TEXT.area}</Text>
            <Text style={styles.introTitle}>{KOREAN_TEXT.completeTitle}</Text>
            <Text style={styles.introDescription}>
              {practiceBackLevel === 2
                ? KOREAN_TEXT.twoBackCompleteBody
                : KOREAN_TEXT.oneBackCompleteBody}
            </Text>
            <View style={styles.introButtonRow}>
              <Pressable
                onPress={restartPractice}
                style={({ pressed }) => [styles.practiceButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.practiceButtonText}>{KOREAN_TEXT.retry}</Text>
              </Pressable>
              <Pressable
                onPress={returnToGame}
                style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.startButtonText}>{KOREAN_TEXT.goToGame}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </ImageBackground>
    </GameLayout>
  );
}

function DebugDifficultySelector({
  selectedDifficultyLevel,
  sourceDifficultyLevel,
  onSelect,
}: {
  selectedDifficultyLevel: NBackDifficultyLevel;
  sourceDifficultyLevel: NBackDifficultyLevel | null;
  onSelect: (difficultyLevel: NBackDifficultyLevel) => void;
}) {
  return (
    <View style={styles.debugDifficultyRow}>
      {[
        { label: 'Lv 1-2: 1BACK', value: 1 },
        { label: 'Lv 3: 2BACK', value: 3 },
      ].map((option) => {
        const isSelected =
          option.value === 3
            ? selectedDifficultyLevel === 3
            : selectedDifficultyLevel === 1 || selectedDifficultyLevel === 2;

        return (
          <Pressable
            accessibilityLabel={`debug n-back practice difficulty ${option.value}`}
            accessibilityRole="button"
            key={option.value}
            onPress={() => onSelect(option.value as NBackDifficultyLevel)}
            style={({ pressed }) => [
              styles.debugDifficultyButton,
              isSelected && styles.debugDifficultyButtonSelected,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text
              style={[
                styles.debugDifficultyButtonText,
                isSelected && styles.debugDifficultyButtonTextSelected,
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
      <Text style={styles.debugDifficultyHint}>
        {sourceDifficultyLevel == null ? 'backend' : 'debug'} difficulty {selectedDifficultyLevel}
      </Text>
    </View>
  );
}
