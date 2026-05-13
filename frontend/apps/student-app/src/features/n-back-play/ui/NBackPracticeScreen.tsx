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
import {
  PRACTICE_CORRECT_FEEDBACK_AUDIO,
  PRACTICE_CORRECT_FEEDBACK_TEXT,
  PRACTICE_WRONG_FEEDBACK_AUDIO,
  PRACTICE_WRONG_FEEDBACK_TEXT,
  playAudioSourceWithCompletion,
  stopAndRemoveAudioPlayer,
} from '@/src/shared/audio';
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
    label: '1-BACK \uC5F0\uC2B5: \uCCAB \uBC88\uC9F8 \uAC04\uC2DD',
    prompt: '\uCCAB \uBC88\uC9F8 \uAC04\uC2DD\uC744 \uAE30\uC5B5\uD574\uC694.',
    sectionTitle: '1-BACK',
    successMessage: '',
    wrongEarlyMessage: '\uC544\uC9C1 \uBE44\uAD50\uD560 \uAC04\uC2DD\uC774 \uC5C6\uC5B4\uC694. \uCCAB \uAC04\uC2DD\uC740 \uB204\uB974\uC9C0 \uB9D0\uACE0 \uAE30\uC5B5\uD574\uC694.',
    wrongMissMessage: '',
  },
  {
    backLevel: 1,
    image: churrosImage,
    instructionAudio: ONE_BACK_TARGET_AUDIO,
    isTarget: true,
    label: '1-BACK \uC5F0\uC2B5: \uAC19\uC740 \uAC04\uC2DD',
    prompt: '\uBC14\uB85C \uC804 \uAC04\uC2DD\uACFC \uAC19\uC73C\uBA74 \uB20C\uB7EC\uBCF4\uC138\uC694.',
    sectionTitle: '1-BACK',
    successMessage: '\uC798\uD588\uC5B4\uC694! \uAC19\uC740 \uAC04\uC2DD\uC774 \uBC14\uB85C \uC804 \uAC04\uC2DD\uACFC \uAC19\uC544\uC694.',
    wrongEarlyMessage: '',
    wrongMissMessage: '\uBC14\uB85C \uC804 \uAC04\uC2DD\uACFC \uAC19\uC73C\uBA74 \uB20C\uB7EC\uC694. \uB2E4\uC2DC \uC0DD\uAC01\uD574\uBCFC\uAE4C\uC694?',
  },
  {
    backLevel: 2,
    image: churrosImage,
    instructionAudio: TWO_BACK_COMPARE_AUDIO,
    isTarget: false,
    label: '2-BACK \uC5F0\uC2B5: \uCCAB \uBC88\uC9F8 \uAC04\uC2DD',
    prompt: '\uCCAB \uBC88\uC9F8 \uAC04\uC2DD\uC744 \uAE30\uC5B5\uD574\uC694.',
    sectionTitle: '2-BACK',
    successMessage: '',
    wrongEarlyMessage: '\uC544\uC9C1 \uB450 \uCE78 \uC804 \uAC04\uC2DD\uACFC \uBE44\uAD50\uD560 \uC218 \uC5C6\uC5B4\uC694. \uCCAB \uAC04\uC2DD\uC740 \uAE30\uC5B5\uD574\uC694.',
    wrongMissMessage: '',
  },
  {
    backLevel: 2,
    image: popcornImage,
    instructionAudio: null,
    isTarget: false,
    label: '2-BACK \uC5F0\uC2B5: \uB450 \uBC88\uC9F8 \uAC04\uC2DD',
    prompt: '\uB450 \uBC88\uC9F8 \uAC04\uC2DD\uC744 \uAE30\uC5B5\uD574\uC694.',
    sectionTitle: '2-BACK',
    successMessage: '',
    wrongEarlyMessage: '\uC544\uC9C1 \uB450 \uCE78 \uC804 \uAC04\uC2DD\uACFC \uBE44\uAD50\uD560 \uC218 \uC5C6\uC5B4\uC694. \uB450 \uBC88\uC9F8 \uAC04\uC2DD\uC740 \uAE30\uC5B5\uD574\uC694.',
    wrongMissMessage: '',
  },
  {
    backLevel: 2,
    image: churrosImage,
    instructionAudio: TWO_BACK_TARGET_AUDIO,
    isTarget: true,
    label: '2-BACK \uC5F0\uC2B5: \uAC19\uC740 \uAC04\uC2DD',
    prompt: '\uB450 \uCE78 \uC804 \uAC04\uC2DD\uACFC \uAC19\uC73C\uBA74 \uB20C\uB7EC\uBCF4\uC138\uC694.',
    sectionTitle: '2-BACK',
    successMessage: '\uC798\uD588\uC5B4\uC694! \uAC19\uC740 \uAC04\uC2DD\uC774 \uB450 \uCE78 \uC804 \uAC04\uC2DD\uACFC \uAC19\uC544\uC694.',
    wrongEarlyMessage: '',
    wrongMissMessage: '\uB450 \uCE78 \uC804 \uAC04\uC2DD\uACFC \uAC19\uC73C\uBA74 \uB20C\uB7EC\uC694. \uB2E4\uC2DC \uC0DD\uAC01\uD574\uBCFC\uAE4C\uC694?',
  },
];

const KOREAN_TEXT = {
  oneBackCompleteBody: '1-BACK \uC5F0\uC2B5\uC744 \uC644\uB8CC\uD588\uC5B4\uC694.',
  twoBackCompleteBody: '2-BACK \uC5F0\uC2B5\uC744 \uC644\uB8CC\uD588\uC5B4\uC694.',
  area: '\uAE30\uC5B5\uB825',
  completeBody: 'N-Back \uC5F0\uC2B5\uC744 \uC644\uB8CC\uD588\uC5B4\uC694.',
  completeTitle: '\uC5F0\uC2B5 \uC644\uB8CC',
  goToGame: '\uC2E4\uC81C \uAC8C\uC784\uC73C\uB85C \uAC08\uAE4C\uC694?',
  listenFeedback: '\uD53C\uB4DC\uBC31\uC744 \uB4E3\uACE0 \uC788\uC5B4\uC694',
  next: '\uB2E4\uC74C \uC5F0\uC2B5\uC73C\uB85C \uAC08\uAC8C\uC694',
  retry: '\uB2E4\uC2DC \uD574\uBCFC\uAC8C\uC694',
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
  const [isFeedbackAudioComplete, setIsFeedbackAudioComplete] = useState(true);
  const [completedInstructionTrialIndex, setCompletedInstructionTrialIndex] = useState<number | null>(
    null,
  );
  const instructionAudioPlayerRef = useRef<AudioPlayer | null>(null);
  const instructionAudioSubscriptionRef = useRef<ReturnType<AudioPlayer['addListener']> | null>(
    null,
  );
  const feedbackAudioPlayerRef = useRef<AudioPlayer | null>(null);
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
        stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
        feedbackAudioPlayerRef.current = null;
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
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;
    router.replace(N_BACK_GAME_ROUTE);
  }, []);

  const restartPractice = useCallback(() => {
    setTrialIndex(0);
    setFeedback(null);
    setIsFeedbackAudioComplete(true);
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
    setIsFeedbackAudioComplete(true);
    setCompletedInstructionTrialIndex(null);
    setPhase('show');
  }, [practiceTrials.length, trialIndex]);

  const retryCurrentTrial = useCallback(() => {
    setFeedback(null);
    setIsFeedbackAudioComplete(true);
    setCompletedInstructionTrialIndex(null);
    setPhase('show');
  }, []);

  const selectDebugDifficultyLevel = useCallback((difficultyLevel: NBackDifficultyLevel) => {
    setDebugDifficultyLevel(difficultyLevel);
    setTrialIndex(0);
    setFeedback(null);
    setIsFeedbackAudioComplete(true);
    setCompletedInstructionTrialIndex(null);
    setPhase('show');
  }, []);

  const handleSnackPress = useCallback(() => {
    if (phase !== 'show' || !currentTrial || !isInstructionComplete) {
      return;
    }

    if (currentTrial.isTarget) {
      setIsFeedbackAudioComplete(false);
      setFeedback({ isCorrect: true, message: PRACTICE_CORRECT_FEEDBACK_TEXT });
      setPhase('feedback');
      return;
    }

    setIsFeedbackAudioComplete(false);
    setFeedback({ isCorrect: false, message: PRACTICE_WRONG_FEEDBACK_TEXT });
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
    if (phase !== 'show' || !currentTrial || !isInstructionComplete || !currentTrial.isTarget) {
      return undefined;
    }

    const timeout = setTimeout(() => {
      setIsFeedbackAudioComplete(false);
      setFeedback({ isCorrect: false, message: PRACTICE_WRONG_FEEDBACK_TEXT });
      setPhase('feedback');
    }, AUTO_ADVANCE_MS);

    return () => clearTimeout(timeout);
  }, [currentTrial, isInstructionComplete, phase]);

  useEffect(() => {
    if (
      phase !== 'feedback' ||
      feedback?.isCorrect !== true ||
      !isFeedbackAudioComplete
    ) {
      return undefined;
    }

    const timeout = setTimeout(() => {
      moveToNextTrial();
    }, 200);

    return () => clearTimeout(timeout);
  }, [feedback?.isCorrect, isFeedbackAudioComplete, moveToNextTrial, phase]);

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
        warnLabel: 'n-back practice feedback audio',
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
      practiceExitLabel={KOREAN_TEXT.goToGame}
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
                {feedback.isCorrect
                  ? PRACTICE_CORRECT_FEEDBACK_TEXT
                  : PRACTICE_WRONG_FEEDBACK_TEXT}
              </Text>
              <Text style={styles.feedbackMessage}>{feedback.message}</Text>
              {feedback.isCorrect ? (
                <Text style={styles.autoAdvanceText}>
                  {isFeedbackAudioComplete
                    ? KOREAN_TEXT.next
                    : KOREAN_TEXT.listenFeedback}
                </Text>
              ) : (
                <Pressable
                  disabled={!isFeedbackAudioComplete}
                  onPress={retryCurrentTrial}
                  style={({ pressed }) => [
                    styles.startButton,
                    !isFeedbackAudioComplete && styles.startButtonDisabled,
                    pressed && isFeedbackAudioComplete && styles.buttonPressed,
                  ]}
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
