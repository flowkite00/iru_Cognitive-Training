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

import vocabularyContextBackgroundImage from '@/assets/images/vocabulary-context/vocabulary-context-background.png';
import vocabularyCorrectAudio from '@/assets/sounds/practice/vocabulary-context/correct.mp3';
import vocabularyGuideAudio from '@/assets/sounds/practice/vocabulary-context/guide.mp3';
import vocabularyWrongAudio from '@/assets/sounds/practice/vocabulary-context/wrong.mp3';
import { stopAndRemoveAudioPlayer } from '@/src/shared/audio';
import { keepKoreanWordsTogether } from '@/src/shared/text/koreanLineBreak';
import { GameLayout } from '@/src/widgets/game-layout';

import { styles } from './VocabularyContextPracticeScreen.styles';

type PracticePhase = 'question' | 'feedback' | 'complete';

type PracticeOption = {
  id: string;
  text: string;
};

type PracticeQuestion = {
  answerId: string;
  explanation: string;
  id: string;
  instructionAudio: AudioSource | null;
  options: PracticeOption[];
  passage: string;
  question: string;
  targetWord: string;
};

type PracticeFeedback = {
  audio: AudioSource | null;
  isCorrect: boolean;
  message: string;
};

const VOCABULARY_CONTEXT_GAME_ROUTE = '/games/language/vocabulary-context' as Href;
const VOCABULARY_CONTEXT_GUIDE_AUDIO: AudioSource = vocabularyGuideAudio;
const VOCABULARY_CONTEXT_CORRECT_AUDIO: AudioSource = vocabularyCorrectAudio;
const VOCABULARY_CONTEXT_WRONG_AUDIO: AudioSource = vocabularyWrongAudio;

const PRACTICE_QUESTIONS: PracticeQuestion[] = [
  {
    answerId: 'apology',
    explanation: '"사과"는 여기에서 미안하다고 말한다는 뜻이에요.',
    id: 'practice-vocabulary-context-1',
    instructionAudio: VOCABULARY_CONTEXT_GUIDE_AUDIO,
    options: [
      { id: 'fruit', text: '먹는 과일' },
      { id: 'apology', text: '미안하다고 말하기' },
      { id: 'gift', text: '선물을 주기' },
      { id: 'promise', text: '약속을 정하기' },
    ],
    passage: '민수는 친구에게 늦어서 사과했어요.',
    question: '"사과"는 어떤 뜻으로 쓰였나요?',
    targetWord: '사과',
  },
];

const KOREAN_TEXT = {
  area: '언어',
  completeBody: '문장 속 낱말의 뜻을 잘 골랐어요. 이제 실제 게임을 시작해볼 수 있어요.',
  completeTitle: '연습 완료',
  goToGame: '게임으로 돌아가기',
  next: '다음 문제',
  retry: '다시해보기',
  tryAgain: '다시 풀어보기',
  wrongTitle: '다시 생각해봐요',
} as const;

export function VocabularyContextPracticeScreen() {
  const [phase, setPhase] = useState<PracticePhase>('question');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [completedInstructionQuestionIndex, setCompletedInstructionQuestionIndex] = useState<
    number | null
  >(null);
  const [isFeedbackAudioComplete, setIsFeedbackAudioComplete] = useState(true);
  const instructionAudioPlayerRef = useRef<AudioPlayer | null>(null);
  const instructionAudioSubscriptionRef = useRef<ReturnType<AudioPlayer['addListener']> | null>(
    null,
  );
  const feedbackAudioPlayerRef = useRef<AudioPlayer | null>(null);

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

  const currentQuestion = PRACTICE_QUESTIONS[questionIndex] ?? null;
  const isInstructionComplete =
    currentQuestion?.instructionAudio == null ||
    completedInstructionQuestionIndex === questionIndex;
  const remainingCount =
    phase === 'complete' ? 0 : Math.max(PRACTICE_QUESTIONS.length - questionIndex, 0);
  const isLastQuestion = questionIndex + 1 >= PRACTICE_QUESTIONS.length;

  const returnToGame = useCallback(() => {
    instructionAudioSubscriptionRef.current?.remove();
    instructionAudioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;
    router.replace(VOCABULARY_CONTEXT_GAME_ROUTE);
  }, []);

  const restartPractice = useCallback(() => {
    setQuestionIndex(0);
    setFeedback(null);
    setCompletedInstructionQuestionIndex(null);
    setPhase('question');
  }, []);

  const retryQuestion = useCallback(() => {
    setFeedback(null);
    setCompletedInstructionQuestionIndex(null);
    setPhase('question');
  }, []);

  const moveToNextQuestion = useCallback(() => {
    if (questionIndex + 1 >= PRACTICE_QUESTIONS.length) {
      setFeedback(null);
      setPhase('complete');
      return;
    }

    setQuestionIndex((prevIndex) => prevIndex + 1);
    setFeedback(null);
    setCompletedInstructionQuestionIndex(null);
    setPhase('question');
  }, [questionIndex]);

  const selectOption = useCallback(
    (optionId: string) => {
      if (!currentQuestion || phase !== 'question' || !isInstructionComplete) {
        return;
      }

      if (optionId === currentQuestion.answerId) {
        setIsFeedbackAudioComplete(VOCABULARY_CONTEXT_CORRECT_AUDIO == null);
        setFeedback({
          audio: VOCABULARY_CONTEXT_CORRECT_AUDIO,
          isCorrect: true,
          message: currentQuestion.explanation,
        });
        setPhase('feedback');
        return;
      }

      setIsFeedbackAudioComplete(VOCABULARY_CONTEXT_WRONG_AUDIO == null);
      setFeedback({
        audio: VOCABULARY_CONTEXT_WRONG_AUDIO,
        isCorrect: false,
        message: '문장 앞뒤를 다시 읽고, 낱말이 어떤 상황에서 쓰였는지 살펴보세요.',
      });
      setPhase('feedback');
    },
    [currentQuestion, isInstructionComplete, phase],
  );

  useEffect(() => {
    instructionAudioSubscriptionRef.current?.remove();
    instructionAudioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;

    if (phase !== 'question' || !currentQuestion || !currentQuestion.instructionAudio) {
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
      instructionAudioSubscriptionRef.current?.remove();
      instructionAudioSubscriptionRef.current = null;
      setCompletedInstructionQuestionIndex(questionIndex);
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
  }, [currentQuestion, phase, questionIndex]);

  useEffect(() => {
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;

    if (phase !== 'feedback' || !feedback?.audio) {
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
      activeGameId="vocabulary-context"
      areaId="language"
      isAttentionMonitoringActive={false}
      onPracticeExit={phase === 'complete' ? undefined : returnToGame}
      practiceExitLabel="게임으로 가기"
      questionTimer={undefined}
      remainingQuestionCount={remainingCount}
      showTimer={false}
      softenChrome
      totalTimer={undefined}
    >
      <ImageBackground
        imageStyle={styles.backgroundImage}
        resizeMode="cover"
        source={vocabularyContextBackgroundImage}
        style={styles.container}
      >
        {phase === 'question' && currentQuestion ? (
          <View style={styles.questionContent}>
            <View style={styles.promptCard}>
              <Text style={styles.passage}>
                {renderTextWithTargetWord(currentQuestion.passage, currentQuestion.targetWord)}
              </Text>
                <Text style={styles.question}>
                  {keepKoreanWordsTogether(currentQuestion.question)}
                </Text>
            </View>

            <View style={styles.optionGrid}>
              {currentQuestion.options.map((option) => (
                <Pressable
                  disabled={!isInstructionComplete}
                  key={option.id}
                  onPress={() => selectOption(option.id)}
                  style={({ pressed }) => [
                    styles.optionButton,
                    !isInstructionComplete && styles.optionButtonDisabled,
                    pressed && isInstructionComplete && styles.pressed,
                  ]}
                >
                    <Text style={styles.optionText}>{keepKoreanWordsTogether(option.text)}</Text>
                </Pressable>
              ))}
            </View>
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
                {feedback.isCorrect ? '잘했어요!' : KOREAN_TEXT.wrongTitle}
              </Text>
              <Text style={styles.feedbackMessage}>
                {keepKoreanWordsTogether(feedback.message)}
              </Text>
              {feedback.isCorrect ? (
                <Pressable
                  disabled={!isFeedbackAudioComplete}
                  onPress={moveToNextQuestion}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    !isFeedbackAudioComplete && styles.primaryButtonDisabled,
                    pressed && isFeedbackAudioComplete && styles.pressed,
                  ]}
                >
                  <Text style={styles.primaryButtonText}>
                    {isLastQuestion ? '연습 완료' : KOREAN_TEXT.next}
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  disabled={!isFeedbackAudioComplete}
                  onPress={retryQuestion}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    !isFeedbackAudioComplete && styles.primaryButtonDisabled,
                    pressed && isFeedbackAudioComplete && styles.pressed,
                  ]}
                >
                  <Text style={styles.primaryButtonText}>{KOREAN_TEXT.tryAgain}</Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : null}

        {phase === 'complete' ? (
          <View style={styles.centerContent}>
            <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
            <Text style={styles.title}>{KOREAN_TEXT.completeTitle}</Text>
            <Text style={styles.description}>
              {keepKoreanWordsTogether(KOREAN_TEXT.completeBody)}
            </Text>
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
      </ImageBackground>
    </GameLayout>
  );
}

function renderTextWithTargetWord(text: string, targetWord: string) {
  const targetIndex = text.indexOf(targetWord);

  if (targetIndex < 0) {
    return keepKoreanWordsTogether(text);
  }

  return (
    <>
      {keepKoreanWordsTogether(text.slice(0, targetIndex))}
      <Text style={styles.targetWord}>
        {keepKoreanWordsTogether(text.slice(targetIndex, targetIndex + targetWord.length))}
      </Text>
      {keepKoreanWordsTogether(text.slice(targetIndex + targetWord.length))}
    </>
  );
}
