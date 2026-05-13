import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioSource,
  type AudioStatus,
} from 'expo-audio';
import { router, useFocusEffect } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ImageBackground, Pressable, Text, View } from 'react-native';

import inferenceSpeakingBackgroundImage from '@/assets/images/inference-speaking/inference-speaking-background.png';
import inferenceSpeakingCorrectAudio from '@/assets/sounds/practice/inference-speaking/correct.mp3';
import inferenceSpeakingGuideAudio from '@/assets/sounds/practice/inference-speaking/guide.mp3';
import inferenceSpeakingWrongAudio from '@/assets/sounds/practice/inference-speaking/wrong.mp3';
import { stopAndRemoveAudioPlayer } from '@/src/shared/audio';
import { keepKoreanWordsTogether } from '@/src/shared/text/koreanLineBreak';
import { GameLayout } from '@/src/widgets/game-layout';

import { styles } from './InferenceSpeakingPracticeScreen.styles';

type PracticePhase = 'question' | 'feedback' | 'complete';

type PracticeOption = {
  id: string;
  text: string;
};

type PracticeQuestion = {
  answerId: string;
  clue: string;
  correctAudio: AudioSource | null;
  explanation: string;
  id: string;
  instructionAudio: AudioSource | null;
  options: PracticeOption[];
  passage: string;
  question: string;
  wrongAudio: AudioSource | null;
};

type PracticeFeedback = {
  audio: AudioSource | null;
  isCorrect: boolean;
  message: string;
};

const INFERENCE_SPEAKING_GAME_ROUTE = '/games/language/inference-speaking' as Href;

const INFERENCE_SPEAKING_GUIDE_AUDIO: AudioSource = inferenceSpeakingGuideAudio;
const INFERENCE_SPEAKING_CORRECT_AUDIO: AudioSource = inferenceSpeakingCorrectAudio;
const INFERENCE_SPEAKING_WRONG_AUDIO: AudioSource = inferenceSpeakingWrongAudio;

const PRACTICE_QUESTIONS: PracticeQuestion[] = [
  {
    answerId: 'rain',
    clue: '하늘이 어두워요. 빗방울이 떨어져요. 우산이 없어요.',
    correctAudio: INFERENCE_SPEAKING_CORRECT_AUDIO,
    explanation:
      '맞았어요. 하늘이 어둡고 빗방울이 떨어지는데 우산이 없어서 비를 맞을 것 같아요.',
    id: 'practice-inference-speaking-1',
    instructionAudio: INFERENCE_SPEAKING_GUIDE_AUDIO,
    options: [
      { id: 'rain', text: '비를 맞을 것 같아요.' },
      { id: 'party', text: '파티에 갈 것 같아요.' },
      { id: 'sleep', text: '잠을 잘 것 같아요.' },
      { id: 'lost', text: '길을 잃을 것 같아요.' },
    ],
    passage:
      '지우는 우산을 가져오지 않았어요. 하늘은 어두워지고, 창문에는 빗방울이 톡톡 떨어졌어요.',
    question: '지우에게 무슨 일이 생길 것 같나요?',
    wrongAudio: INFERENCE_SPEAKING_WRONG_AUDIO,
  },
];

const KOREAN_TEXT = {
  area: '언어',
  completeBody:
    '이야기에서 힌트를 찾아보고 무슨 일이 생길지 잘 생각했어요. 이제 게임으로 돌아가서 시작해볼게요.',
  completeTitle: '연습 완료',
  goToGame: '게임으로 돌아가기',
  next: '연습 완료',
  retry: '다시 해보기',
  tryAgain: '다시 골라보기',
  wrongMessagePrefix: '이야기에서 힌트를 다시 찾아보고 알맞은 답을 골라보세요.',
  wrongTitle: '다시 생각해볼게요',
} as const;

export function InferenceSpeakingPracticeScreen() {
  const [phase, setPhase] = useState<PracticePhase>('question');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [completedInstructionQuestionIndex, setCompletedInstructionQuestionIndex] = useState<
    number | null
  >(null);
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

  const currentQuestion = PRACTICE_QUESTIONS[questionIndex] ?? null;
  const isInstructionComplete =
    currentQuestion?.instructionAudio == null ||
    completedInstructionQuestionIndex === questionIndex;
  const remainingCount =
    phase === 'complete' ? 0 : Math.max(PRACTICE_QUESTIONS.length - questionIndex, 0);
  const isLastQuestion = questionIndex + 1 >= PRACTICE_QUESTIONS.length;
  const shouldShowPlayBackground = phase === 'question' || phase === 'feedback';

  const returnToGame = useCallback(() => {
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;
    router.replace(INFERENCE_SPEAKING_GAME_ROUTE);
  }, []);

  const restartPractice = useCallback(() => {
    setPhase('question');
    setQuestionIndex(0);
    setFeedback(null);
    setSelectedOptionId(null);
    setCompletedInstructionQuestionIndex(null);
    setIsFeedbackAudioComplete(true);
  }, []);

  const retryQuestion = useCallback(() => {
    setFeedback(null);
    setSelectedOptionId(null);
    setCompletedInstructionQuestionIndex(null);
    setIsFeedbackAudioComplete(true);
    setPhase('question');
  }, []);

  const moveToNextQuestion = useCallback(() => {
    if (isLastQuestion) {
      setFeedback(null);
      setSelectedOptionId(null);
      setPhase('complete');
      return;
    }

    setFeedback(null);
    setSelectedOptionId(null);
    setCompletedInstructionQuestionIndex(null);
    setIsFeedbackAudioComplete(true);
    setQuestionIndex((prevIndex) => prevIndex + 1);
    setPhase('question');
  }, [isLastQuestion]);

  const selectOption = useCallback(
    (optionId: string) => {
      if (!currentQuestion || phase !== 'question' || !isInstructionComplete) {
        return;
      }

      const isCorrect = optionId === currentQuestion.answerId;
      setSelectedOptionId(optionId);
      setFeedback({
        audio: isCorrect ? currentQuestion.correctAudio : currentQuestion.wrongAudio,
        isCorrect,
        message: isCorrect
          ? currentQuestion.explanation
          : `${KOREAN_TEXT.wrongMessagePrefix}\n\n힌트: ${currentQuestion.clue}`,
      });
      setIsFeedbackAudioComplete(
        isCorrect ? currentQuestion.correctAudio == null : currentQuestion.wrongAudio == null,
      );
      setPhase('feedback');
    },
    [currentQuestion, isInstructionComplete, phase],
  );

  useEffect(() => {
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;

    if (phase !== 'question' || !currentQuestion?.instructionAudio) {
      return undefined;
    }

    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    });

    const player = createAudioPlayer(currentQuestion.instructionAudio, {
      keepAudioSessionActive: true,
      updateInterval: 250,
    });
    let hasCompletedInstruction = false;
    const completeInstruction = () => {
      if (hasCompletedInstruction) {
        return;
      }

      hasCompletedInstruction = true;
      setCompletedInstructionQuestionIndex(questionIndex);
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

    instructionAudioPlayerRef.current = player;
    player.play();

    return () => {
      subscription.remove();
      if (instructionAudioPlayerRef.current === player) {
        instructionAudioPlayerRef.current = null;
      }
      stopAndRemoveAudioPlayer(player);
    };
  }, [currentQuestion, phase, questionIndex]);

  useEffect(() => {
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;

    if (phase !== 'feedback' || feedback?.audio == null) {
      return undefined;
    }

    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    });

    const player = createAudioPlayer(feedback.audio, {
      keepAudioSessionActive: true,
      updateInterval: 250,
    });
    let hasCompletedFeedbackAudio = false;
    const completeFeedbackAudio = () => {
      if (hasCompletedFeedbackAudio) {
        return;
      }

      hasCompletedFeedbackAudio = true;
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

    feedbackAudioPlayerRef.current = player;
    player.play();

    return () => {
      subscription.remove();
      if (feedbackAudioPlayerRef.current === player) {
        feedbackAudioPlayerRef.current = null;
      }
      stopAndRemoveAudioPlayer(player);
    };
  }, [feedback?.audio, phase]);

  return (
    <GameLayout
      activeGameId="inference-speaking"
      areaId="language"
      isAttentionMonitoringActive={false}
      onPracticeExit={phase === 'complete' ? undefined : returnToGame}
      practiceExitLabel={KOREAN_TEXT.goToGame}
      questionTimer={undefined}
      remainingQuestionCount={remainingCount}
      showTimer={false}
      softenChrome
      totalTimer={undefined}
    >
      <View style={styles.container}>
        {shouldShowPlayBackground ? (
          <ImageBackground
            imageStyle={styles.backgroundImage}
            resizeMode="cover"
            source={inferenceSpeakingBackgroundImage}
            style={styles.backgroundLayer}
          />
        ) : null}

        {(phase === 'question' || phase === 'feedback') && currentQuestion ? (
          <View style={styles.questionContent}>
            <View style={styles.contentColumn}>
              <View style={styles.promptCard}>
                <Text style={styles.passage}>
                  {keepKoreanWordsTogether(currentQuestion.passage)}
                </Text>
                <Text style={styles.question}>
                  {keepKoreanWordsTogether(currentQuestion.question)}
                </Text>
                <Text style={styles.clueText}>
                  {keepKoreanWordsTogether(`힌트: ${currentQuestion.clue}`)}
                </Text>
              </View>

              <View style={styles.optionGrid}>
                {currentQuestion.options.map((option) => {
                  const isAnswer = option.id === currentQuestion.answerId;
                  const isSelected = option.id === selectedOptionId;
                  const shouldRevealAnswer = phase === 'feedback' && isAnswer;
                  const shouldMarkWrong = phase === 'feedback' && isSelected && !isAnswer;

                  return (
                    <Pressable
                      disabled={phase === 'feedback' || !isInstructionComplete}
                      key={option.id}
                      onPress={() => selectOption(option.id)}
                      style={({ pressed }) => [
                        styles.optionButton,
                        !isInstructionComplete && styles.optionButtonDisabled,
                        shouldRevealAnswer && styles.correctOptionButton,
                        shouldMarkWrong && styles.wrongOptionButton,
                        pressed && isInstructionComplete && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          shouldRevealAnswer && styles.correctOptionText,
                          shouldMarkWrong && styles.wrongOptionText,
                        ]}
                      >
                        {keepKoreanWordsTogether(option.text)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

            </View>
          </View>
        ) : null}

        {phase === 'feedback' && feedback ? (
          <View style={styles.feedbackOverlay}>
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
                {feedback.isCorrect ? '맞았어요!' : KOREAN_TEXT.wrongTitle}
              </Text>
              <Text style={styles.feedbackMessage}>{feedback.message}</Text>
              <Pressable
                disabled={!isFeedbackAudioComplete}
                onPress={feedback.isCorrect ? moveToNextQuestion : retryQuestion}
                style={({ pressed }) => [
                  styles.primaryButton,
                  !isFeedbackAudioComplete && styles.primaryButtonDisabled,
                  pressed && isFeedbackAudioComplete && styles.pressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>
                  {feedback.isCorrect ? KOREAN_TEXT.next : KOREAN_TEXT.tryAgain}
                </Text>
              </Pressable>
            </View>
          </View>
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
      </View>
    </GameLayout>
  );
}
