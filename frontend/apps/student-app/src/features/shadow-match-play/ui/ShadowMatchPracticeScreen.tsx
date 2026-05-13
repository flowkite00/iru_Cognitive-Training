import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioSource,
  type AudioStatus,
} from 'expo-audio';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ImageBackground, Pressable, Text, View, type ImageSourcePropType } from 'react-native';

import optionWaterdropImage from '@/assets/images/shadow/level1/option_A_waterdrop.png';
import optionHeartImage from '@/assets/images/shadow/level1/option_B_heart.png';
import optionSpadeImage from '@/assets/images/shadow/level1/option_C_spade.png';
import optionShieldImage from '@/assets/images/shadow/level1/option_D_shield.png';
import problemImage from '@/assets/images/shadow/level1/problem.png';
import shadowLevel2OptionAImage from '@/assets/images/shadow/level2/option_a.png';
import shadowLevel2OptionBImage from '@/assets/images/shadow/level2/option_b.png';
import shadowLevel2OptionCImage from '@/assets/images/shadow/level2/option_c.png';
import shadowLevel2OptionDImage from '@/assets/images/shadow/level2/option_d.png';
import shadowLevel2ProblemImage from '@/assets/images/shadow/level2/problem.png';
import shadowLevel3OptionAImage from '@/assets/images/shadow/level3/option_a.png';
import shadowLevel3OptionBImage from '@/assets/images/shadow/level3/option_b.png';
import shadowLevel3OptionCImage from '@/assets/images/shadow/level3/option_c.png';
import shadowLevel3OptionDImage from '@/assets/images/shadow/level3/option_d.png';
import shadowLevel3ProblemImage from '@/assets/images/shadow/level3/problem.png';
import shadowMatchBackgroundImage from '@/assets/images/shadow/shadow-match-background-ticket-office.png';
import shadowMatchCorrectAudio from '@/assets/sounds/practice/shadow-match/correct.mp3';
import level1GuideAudio from '@/assets/sounds/practice/shadow-match/guide.mp3';
import level2GuideAudio from '@/assets/sounds/practice/shadow-match/level2-guide.mp3';
import level3GuideAudio from '@/assets/sounds/practice/shadow-match/level3-guide.mp3';
import shadowMatchWrongAudio from '@/assets/sounds/practice/shadow-match/wrong.mp3';
import { getBackendTrainingGameLevels } from '@/src/features/session-flow/model/store';
import { stopAndRemoveAudioPlayer } from '@/src/shared/audio';
import { GameLayout } from '@/src/widgets/game-layout';

import { styles } from './ShadowMatchShared.styles';
import {
  toShadowMatchDifficultyLevel,
  type ShadowMatchDifficultyLevel,
} from '../model/difficulty';

type PracticePhase = 'question' | 'feedback' | 'complete';

type PracticeOption = {
  id: string;
  image: ImageSourcePropType;
  isAnswer: boolean;
  label: string;
};

type PracticeLevel = {
  completeBody: string;
  difficultyLevel: ShadowMatchDifficultyLevel;
  guideAudio: AudioSource;
  guideText: string;
  helperImage?: ImageSourcePropType;
  helperImagePosition?: 'side';
  options: PracticeOption[];
  problemImage: ImageSourcePropType;
};

type PracticeFeedback = {
  audio: AudioSource;
  isCorrect: boolean;
  message: string;
  selectedOptionId: string;
  title: string;
};

const SHADOW_MATCH_GAME_ROUTE = '/games/attention/shadow-match' as Href;
const LEVEL1_GUIDE_AUDIO: AudioSource = level1GuideAudio;
const LEVEL2_GUIDE_AUDIO: AudioSource = level2GuideAudio;
const LEVEL3_GUIDE_AUDIO: AudioSource = level3GuideAudio;
const INSTRUCTION_AUDIO_FALLBACK_MS = 5000;
const FEEDBACK_AUDIO_FALLBACK_MS = 3500;
const PRACTICE_LEVELS: Record<ShadowMatchDifficultyLevel, PracticeLevel> = {
  1: {
    completeBody: '기본 그림 조각 찾기 연습을 마쳤어요.',
    difficultyLevel: 1,
    guideAudio: LEVEL1_GUIDE_AUDIO,
    guideText: '빈 곳에 맞는 그림 조각을 골라요.',
    options: [
      { id: 'level1-waterdrop', image: optionWaterdropImage, isAnswer: false, label: '1' },
      { id: 'level1-heart', image: optionHeartImage, isAnswer: true, label: '2' },
      { id: 'level1-spade', image: optionSpadeImage, isAnswer: false, label: '3' },
      { id: 'level1-shield', image: optionShieldImage, isAnswer: false, label: '4' },
    ],
    problemImage,
  },
  2: {
    completeBody: '같은 모양 찾기 연습을 마쳤어요.',
    difficultyLevel: 2,
    guideAudio: LEVEL2_GUIDE_AUDIO,
    guideText: '보기와 같은 모양의 그림을 골라요.',
    options: [
      { id: 'level2-a', image: shadowLevel2OptionAImage, isAnswer: false, label: '1' },
      { id: 'level2-b', image: shadowLevel2OptionBImage, isAnswer: true, label: '2' },
      { id: 'level2-c', image: shadowLevel2OptionCImage, isAnswer: false, label: '3' },
      { id: 'level2-d', image: shadowLevel2OptionDImage, isAnswer: false, label: '4' },
    ],
    problemImage: shadowLevel2ProblemImage,
  },
  3: {
    completeBody: '복잡한 그림 조립 연습을 마쳤어요.',
    difficultyLevel: 3,
    guideAudio: LEVEL3_GUIDE_AUDIO,
    guideText: '여러 조각을 떠올려 완성된 그림을 골라요.',
    options: [
      { id: 'level3-a', image: shadowLevel3OptionAImage, isAnswer: false, label: '1' },
      { id: 'level3-b', image: shadowLevel3OptionBImage, isAnswer: false, label: '2' },
      { id: 'level3-c', image: shadowLevel3OptionCImage, isAnswer: false, label: '3' },
      { id: 'level3-d', image: shadowLevel3OptionDImage, isAnswer: true, label: '4' },
    ],
    problemImage: shadowLevel3ProblemImage,
  },
};

const KOREAN_TEXT = {
  completeBody: '빈칸에 맞는 조각을 잘 찾았어요. 이제 게임으로 돌아가서 패턴 찾기를 시작해볼게요.',
  completeTitle: '연습 완료',
  correctMessage: '맞았어요. 빈칸에 맞는 조각을 잘 골랐어요.',
  correctTitle: '맞았어요!',
  guide: '접은 그림을 펼쳤을 때 빈칸에 맞는 조각을 골라요.',
  retry: '다시 해보기',
  returnToGame: '게임으로 돌아가기',
  wrongMessage: '다시 볼게요. 빈칸 모양을 보고 맞는 조각을 골라보세요.',
  wrongTitle: '다시 생각해볼게요',
} as const;

function parseDifficultyLevel(value: unknown): ShadowMatchDifficultyLevel | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  const numericValue =
    typeof candidate === 'string' && candidate.length > 0 ? Number(candidate) : candidate;

  return toShadowMatchDifficultyLevel(numericValue);
}

function readAssignedShadowDifficultyLevel(): ShadowMatchDifficultyLevel {
  const firstLevel = getBackendTrainingGameLevels('attention')[0];

  if (!firstLevel) {
    return 1;
  }

  const payload = isRecord(firstLevel.payload) ? firstLevel.payload : null;

  return (
    toShadowMatchDifficultyLevel(payload?.difficultyLevel) ??
    toShadowMatchDifficultyLevel(firstLevel.difficultyLevel) ??
    1
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function ShadowMatchPracticeScreen() {
  const searchParams = useLocalSearchParams();
  const backendDifficultyLevel = useMemo(() => readAssignedShadowDifficultyLevel(), []);
  const [debugDifficultyLevel, setDebugDifficultyLevel] =
    useState<ShadowMatchDifficultyLevel | null>(
      () => parseDifficultyLevel(searchParams.difficultyLevel),
    );
  const [phase, setPhase] = useState<PracticePhase>('question');
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [isInstructionComplete, setIsInstructionComplete] = useState(false);
  const [isFeedbackAudioComplete, setIsFeedbackAudioComplete] = useState(true);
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

  const selectedDifficultyLevel = debugDifficultyLevel ?? backendDifficultyLevel;
  const practiceLevel = PRACTICE_LEVELS[selectedDifficultyLevel];
  const answerOption = useMemo(
    () => practiceLevel.options.find((option) => option.isAnswer) ?? practiceLevel.options[0],
    [practiceLevel],
  );
  const instructionAudio = practiceLevel.guideAudio;
  const shouldPlayInstructionAudio = instructionAudio != null;
  const isQuestionReady = !shouldPlayInstructionAudio || isInstructionComplete;
  const showSideHelper =
    practiceLevel.helperImage && practiceLevel.helperImagePosition === 'side';

  const returnToGame = useCallback(() => {
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;
    router.replace(SHADOW_MATCH_GAME_ROUTE);
  }, []);

  const restartPractice = useCallback(() => {
    setFeedback(null);
    setIsInstructionComplete(false);
    setIsFeedbackAudioComplete(true);
    setPhase('question');
  }, []);

  const retryQuestion = useCallback(() => {
    setFeedback(null);
    setIsInstructionComplete(false);
    setIsFeedbackAudioComplete(true);
    setPhase('question');
  }, []);

  const selectDebugDifficultyLevel = useCallback((difficultyLevel: ShadowMatchDifficultyLevel) => {
    setDebugDifficultyLevel(difficultyLevel);
    setFeedback(null);
    setIsInstructionComplete(false);
    setIsFeedbackAudioComplete(true);
    setPhase('question');
  }, []);

  const completePractice = useCallback(() => {
    setFeedback(null);
    setPhase('complete');
  }, []);

  const handleOptionPress = useCallback((option: PracticeOption) => {
    if (phase !== 'question' || !isQuestionReady) {
      return;
    }

    setFeedback({
      audio: option.isAnswer ? shadowMatchCorrectAudio : shadowMatchWrongAudio,
      isCorrect: option.isAnswer,
      message: option.isAnswer ? KOREAN_TEXT.correctMessage : KOREAN_TEXT.wrongMessage,
      selectedOptionId: option.id,
      title: option.isAnswer ? KOREAN_TEXT.correctTitle : KOREAN_TEXT.wrongTitle,
    });
    setIsFeedbackAudioComplete(false);
    setPhase('feedback');
  }, [isQuestionReady, phase]);

  useEffect(() => {
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;

    if (phase !== 'question' || !shouldPlayInstructionAudio) {
      return undefined;
    }

    const player = createAudioPlayer(instructionAudio, {
      keepAudioSessionActive: true,
      updateInterval: 250,
    });
    let hasCompletedInstruction = false;
    const completeInstruction = () => {
      if (hasCompletedInstruction) {
        return;
      }

      hasCompletedInstruction = true;
      setIsInstructionComplete(true);
    };
    const subscription = player.addListener(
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
    const fallbackTimeout = setTimeout(completeInstruction, INSTRUCTION_AUDIO_FALLBACK_MS);

    instructionAudioPlayerRef.current = player;
    let isCancelled = false;

    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    })
      .then(() => {
        if (isCancelled || instructionAudioPlayerRef.current !== player) {
          return;
        }

        player.play();
      })
      .catch((error: unknown) => {
        console.warn('[student-app] failed to prepare shadow match guide audio', error);
        completeInstruction();
      });

    return () => {
      isCancelled = true;
      clearTimeout(fallbackTimeout);
      subscription.remove();
      if (instructionAudioPlayerRef.current === player) {
        instructionAudioPlayerRef.current = null;
      }
      stopAndRemoveAudioPlayer(player);
    };
  }, [instructionAudio, phase, shouldPlayInstructionAudio]);

  useEffect(() => {
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;

    if (phase !== 'feedback' || !feedback) {
      return undefined;
    }

    const player = createAudioPlayer(feedback.audio, {
      keepAudioSessionActive: true,
      updateInterval: 250,
    });
    let hasCompletedFeedback = false;
    const completeFeedbackAudio = () => {
      if (hasCompletedFeedback) {
        return;
      }

      hasCompletedFeedback = true;
      setIsFeedbackAudioComplete(true);
    };
    const subscription = player.addListener(
      'playbackStatusUpdate',
      (status: AudioStatus) => {
        if (
          status.didJustFinish ||
          (status.duration > 0 && status.currentTime >= status.duration)
        ) {
          completeFeedbackAudio();
        }
      },
    );
    const fallbackTimeout = setTimeout(completeFeedbackAudio, FEEDBACK_AUDIO_FALLBACK_MS);

    feedbackAudioPlayerRef.current = player;
    let isCancelled = false;

    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    })
      .then(() => {
        if (isCancelled || feedbackAudioPlayerRef.current !== player) {
          return;
        }

        player.play();
      })
      .catch((error: unknown) => {
        console.warn('[student-app] failed to prepare shadow match feedback audio', error);
        completeFeedbackAudio();
      });

    return () => {
      isCancelled = true;
      clearTimeout(fallbackTimeout);
      subscription.remove();
      if (feedbackAudioPlayerRef.current === player) {
        feedbackAudioPlayerRef.current = null;
      }
      stopAndRemoveAudioPlayer(player);
    };
  }, [feedback, phase]);

  return (
    <GameLayout
      activeGameId="shadow-match"
      areaId="attention"
      guideTextOverride={practiceLevel.guideText}
      isAttentionMonitoringActive={false}
      isAreaComplete={false}
      onPracticeExit={phase === 'complete' ? undefined : returnToGame}
      practiceExitLabel={KOREAN_TEXT.returnToGame}
      questionTimer={undefined}
      remainingQuestionCount={phase === 'complete' ? 0 : 1}
      showTimer={false}
      softenChrome
      totalTimer={undefined}
    >
      {phase !== 'complete' ? (
        <View style={styles.container}>
          <ImageBackground
            imageStyle={styles.backgroundImage}
            resizeMode="cover"
            source={shadowMatchBackgroundImage}
            style={styles.backgroundLayer}
          />

          {__DEV__ ? (
            <DebugDifficultySelector
              selectedDifficultyLevel={selectedDifficultyLevel}
              sourceDifficultyLevel={debugDifficultyLevel}
              onSelect={selectDebugDifficultyLevel}
            />
          ) : null}

          <View style={styles.content}>
            <View style={styles.leftPanel}>
              <View style={styles.practiceTitleSpacer} />

              <View style={styles.problemCard}>
                {showSideHelper ? (
                  <View style={styles.sideBySideProblemRow}>
                    <View style={styles.sideProblemPanel}>
                      <Image
                        cachePolicy="memory-disk"
                        contentFit="contain"
                        source={practiceLevel.problemImage}
                        style={styles.sideProblemImage}
                      />
                    </View>
                    <View style={styles.sideHelperPanel}>
                      <Image
                        cachePolicy="memory-disk"
                        contentFit="contain"
                        source={practiceLevel.helperImage}
                        style={styles.sideHelperImage}
                      />
                    </View>
                  </View>
                ) : (
                  <Image
                    cachePolicy="memory-disk"
                    contentFit="contain"
                    source={practiceLevel.problemImage}
                    style={styles.problemImage}
                  />
                )}
              </View>
            </View>

            <View style={styles.rightPanel}>
              <View style={styles.optionGrid}>
                {practiceLevel.options.map((option) => {
                  const isSelected = option.id === feedback?.selectedOptionId;
                  const shouldShowAnswer = phase === 'feedback' && option.id === answerOption.id;
                  const shouldShowWrong =
                    phase === 'feedback' && isSelected && option.id !== answerOption.id;

                  return (
                    <Pressable
                      accessibilityLabel={`shadow practice option ${option.label}`}
                      accessibilityRole="button"
                      disabled={phase !== 'question' || !isQuestionReady}
                      key={option.id}
                      onPress={() => handleOptionPress(option)}
                      style={({ pressed }) => [
                        styles.optionCard,
                        shouldShowAnswer && styles.optionCardCorrect,
                        shouldShowWrong && styles.optionCardWrong,
                        !isQuestionReady && styles.optionCardLocked,
                        pressed &&
                          phase === 'question' &&
                          isQuestionReady &&
                          styles.buttonPressed,
                      ]}
                    >
                      <View
                        style={[
                          styles.optionBadge,
                          (shouldShowAnswer || shouldShowWrong) && styles.optionBadgeSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.optionBadgeText,
                            (shouldShowAnswer || shouldShowWrong) && styles.optionBadgeTextSelected,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </View>
                      <Image
                        cachePolicy="memory-disk"
                        contentFit="contain"
                        source={option.image}
                        style={styles.optionImage}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </View>
      ) : null}

      {phase === 'feedback' && feedback ? (
        <View style={styles.practiceFeedbackOverlay}>
          <View
            style={[
              styles.practiceFeedbackPanel,
              feedback.isCorrect ? styles.practicePanelCorrect : styles.practicePanelWrong,
            ]}
          >
            <Text
              style={[
                styles.practiceFeedbackTitle,
                feedback.isCorrect ? styles.practiceTitleCorrect : styles.practiceTitleWrong,
              ]}
            >
              {feedback.title}
            </Text>
            <Text style={styles.practiceFeedbackMessage}>{feedback.message}</Text>
            <Pressable
              disabled={!isFeedbackAudioComplete}
              onPress={feedback.isCorrect ? completePractice : retryQuestion}
              style={({ pressed }) => [
                styles.startButton,
                !isFeedbackAudioComplete && styles.startButtonDisabled,
                pressed && isFeedbackAudioComplete && styles.buttonPressed,
              ]}
            >
              <Text style={styles.startButtonText}>
                {feedback.isCorrect ? KOREAN_TEXT.completeTitle : '다시 골라보기'}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {phase === 'complete' ? (
        <View style={styles.practiceCenterContent}>
          <Text style={styles.practiceTitle}>{KOREAN_TEXT.completeTitle}</Text>
          <Text style={styles.practiceDescription}>{practiceLevel.completeBody}</Text>
          <View style={styles.introButtonRow}>
            <Pressable
              onPress={restartPractice}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.secondaryButtonText}>{KOREAN_TEXT.retry}</Text>
            </Pressable>
            <Pressable
              onPress={returnToGame}
              style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.startButtonText}>{KOREAN_TEXT.returnToGame}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </GameLayout>
  );
}

function DebugDifficultySelector({
  selectedDifficultyLevel,
  sourceDifficultyLevel,
  onSelect,
}: {
  selectedDifficultyLevel: ShadowMatchDifficultyLevel;
  sourceDifficultyLevel: ShadowMatchDifficultyLevel | null;
  onSelect: (difficultyLevel: ShadowMatchDifficultyLevel) => void;
}) {
  return (
    <View style={styles.debugDifficultyOverlayRow}>
      {[
        { label: 'Lv 1', value: 1 },
        { label: 'Lv 2', value: 2 },
        { label: 'Lv 3', value: 3 },
      ].map((option) => {
        const isSelected = selectedDifficultyLevel === option.value;

        return (
          <Pressable
            accessibilityLabel={`debug shadow practice difficulty ${option.value}`}
            accessibilityRole="button"
            key={option.value}
            onPress={() => onSelect(option.value as ShadowMatchDifficultyLevel)}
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
