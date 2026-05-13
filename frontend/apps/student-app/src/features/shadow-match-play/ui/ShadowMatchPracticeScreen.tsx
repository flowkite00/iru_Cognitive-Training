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
import { ImageBackground, Pressable, Text, View, type ImageSourcePropType } from 'react-native';

import optionWaterdropImage from '@/assets/images/shadow/level1/option_A_waterdrop.png';
import optionHeartImage from '@/assets/images/shadow/level1/option_B_heart.png';
import optionSpadeImage from '@/assets/images/shadow/level1/option_C_spade.png';
import optionShieldImage from '@/assets/images/shadow/level1/option_D_shield.png';
import problemImage from '@/assets/images/shadow/level1/problem.png';
import shadowMatchBackgroundImage from '@/assets/images/shadow/shadow-match-background-ticket-office.png';
import shadowMatchCorrectAudio from '@/assets/sounds/practice/shadow-match/correct.mp3';
import shadowMatchGuideAudio from '@/assets/sounds/practice/shadow-match/guide.mp3';
import shadowMatchWrongAudio from '@/assets/sounds/practice/shadow-match/wrong.mp3';
import { stopAndRemoveAudioPlayer } from '@/src/shared/audio';
import { GameLayout } from '@/src/widgets/game-layout';

import { styles } from './ShadowMatchShared.styles';

type PracticePhase = 'question' | 'feedback' | 'complete';

type PracticeOption = {
  id: string;
  image: ImageSourcePropType;
  isAnswer: boolean;
  label: string;
};

type PracticeFeedback = {
  audio: AudioSource;
  isCorrect: boolean;
  message: string;
  selectedOptionId: string;
  title: string;
};

const SHADOW_MATCH_GAME_ROUTE = '/games/attention/shadow-match' as Href;
const INSTRUCTION_AUDIO_FALLBACK_MS = 5000;
const FEEDBACK_AUDIO_FALLBACK_MS = 3500;
const PRACTICE_OPTIONS: PracticeOption[] = [
  { id: 'waterdrop', image: optionWaterdropImage, isAnswer: false, label: '1' },
  { id: 'heart', image: optionHeartImage, isAnswer: true, label: '2' },
  { id: 'spade', image: optionSpadeImage, isAnswer: false, label: '3' },
  { id: 'shield', image: optionShieldImage, isAnswer: false, label: '4' },
];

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

export function ShadowMatchPracticeScreen() {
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

  const answerOption = useMemo(
    () => PRACTICE_OPTIONS.find((option) => option.isAnswer) ?? PRACTICE_OPTIONS[0],
    [],
  );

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

  const completePractice = useCallback(() => {
    setFeedback(null);
    setPhase('complete');
  }, []);

  const handleOptionPress = useCallback((option: PracticeOption) => {
    if (phase !== 'question' || !isInstructionComplete) {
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
  }, [isInstructionComplete, phase]);

  useEffect(() => {
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;

    if (phase !== 'question') {
      return undefined;
    }

    const player = createAudioPlayer(shadowMatchGuideAudio, {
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
  }, [phase]);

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
      guideTextOverride={KOREAN_TEXT.guide}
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

          <View style={styles.content}>
            <View style={styles.leftPanel}>
              <View style={styles.practiceTitleSpacer} />

              <View style={styles.problemCard}>
                <Image
                  cachePolicy="memory-disk"
                  contentFit="contain"
                  source={problemImage}
                  style={styles.problemImage}
                />
              </View>
            </View>

            <View style={styles.rightPanel}>
              <View style={styles.optionGrid}>
                {PRACTICE_OPTIONS.map((option) => {
                  const isSelected = option.id === feedback?.selectedOptionId;
                  const shouldShowAnswer = phase === 'feedback' && option.id === answerOption.id;
                  const shouldShowWrong =
                    phase === 'feedback' && isSelected && option.id !== answerOption.id;

                  return (
                    <Pressable
                      accessibilityLabel={`shadow practice option ${option.label}`}
                      accessibilityRole="button"
                      disabled={phase !== 'question' || !isInstructionComplete}
                      key={option.id}
                      onPress={() => handleOptionPress(option)}
                      style={({ pressed }) => [
                        styles.optionCard,
                        shouldShowAnswer && styles.optionCardCorrect,
                        shouldShowWrong && styles.optionCardWrong,
                        !isInstructionComplete && styles.optionCardLocked,
                        pressed &&
                          phase === 'question' &&
                          isInstructionComplete &&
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
          <Text style={styles.practiceDescription}>{KOREAN_TEXT.completeBody}</Text>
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
