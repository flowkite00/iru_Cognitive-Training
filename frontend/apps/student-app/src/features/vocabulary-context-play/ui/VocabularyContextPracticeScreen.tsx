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
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ImageBackground,
  Pressable,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';

import practiceP01Image from '@/assets/images/vocabulary-context/practice-p-01-greeting.png';
import practiceP02Image from '@/assets/images/vocabulary-context/practice-p-02-thanks.png';
import practiceP03Image from '@/assets/images/vocabulary-context/practice-p-03-sorry.png';
import vocabularyContextBackgroundImage from '@/assets/images/vocabulary-context/vocabulary-context-background.png';
import vocabularyGuideAudio from '@/assets/sounds/practice/vocabulary-context/guide.mp3';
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
  image: ImageSourcePropType;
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

const PRACTICE_QUESTIONS: PracticeQuestion[] = [
  {
    answerId: 'greeting',
    explanation: '"인사"는 친구를 만났을 때 하는 말이에요.',
    id: 'practice-vocabulary-context-p-01',
    image: practiceP01Image,
    instructionAudio: VOCABULARY_CONTEXT_GUIDE_AUDIO,
    options: [
      { id: 'greeting', text: '만났을 때 하는 말' },
      { id: 'meal', text: '밥 먹는 일' },
      { id: 'sleep', text: '잠자는 일' },
    ],
    passage: '친구를 만났어요. “안녕” 하고 인사했어요.',
    question: '인사는 어떤 뜻일까요?',
    targetWord: '인사',
  },
  {
    answerId: 'thanks',
    explanation: '"고마워"는 도움을 받았을 때 하는 말이에요.',
    id: 'practice-vocabulary-context-p-02',
    image: practiceP02Image,
    instructionAudio: VOCABULARY_CONTEXT_GUIDE_AUDIO,
    options: [
      { id: 'dislike', text: '싫다는 말' },
      { id: 'thanks', text: '도움받았을 때 하는 말' },
      { id: 'hurry', text: '빨리 가자는 말' },
    ],
    passage: '친구가 연필을 주워 줬어요. 고마워라고 했어요.',
    question: '고마워는 어떤 뜻일까요?',
    targetWord: '고마워',
  },
  {
    answerId: 'sorry',
    explanation: '"미안해"는 잘못했을 때 하는 말이에요.',
    id: 'practice-vocabulary-context-p-03',
    image: practiceP03Image,
    instructionAudio: VOCABULARY_CONTEXT_GUIDE_AUDIO,
    options: [
      { id: 'play', text: '놀자는 말' },
      { id: 'hungry', text: '배고프다는 말' },
      { id: 'sorry', text: '잘못했을 때 하는 말' },
    ],
    passage: '친구 발을 밟았어요. 미안해라고 했어요.',
    question: '미안해는 어떤 뜻일까요?',
    targetWord: '미안해',
  },
];
const VALIDATED_PRACTICE_QUESTIONS = validatePracticeQuestions(PRACTICE_QUESTIONS);

const KOREAN_TEXT = {
  area: '언어',
  completeBody:
    '문장 속 낱말의 뜻을 잘 찾았어요. 이제 실제 게임에서도 문장을 보고 알맞은 뜻을 골라봐요.',
  completeTitle: '연습 완료',
  correctTitle: PRACTICE_CORRECT_FEEDBACK_TEXT,
  goToGame: '실제 게임으로 갈까요?',
  retry: '다시 해볼게요',
  tryAgain: '다시 해볼게요',
  wrongMessage: PRACTICE_WRONG_FEEDBACK_TEXT,
  wrongTitle: PRACTICE_WRONG_FEEDBACK_TEXT,
} as const;

function selectRandomPracticeQuestion() {
  const index = Math.floor(Math.random() * VALIDATED_PRACTICE_QUESTIONS.length);

  return VALIDATED_PRACTICE_QUESTIONS[index];
}

function validatePracticeQuestions(questions: PracticeQuestion[]) {
  if (questions.length !== 3) {
    throw new Error('VocabularyContextPracticeScreen: expected exactly 3 practice questions.');
  }

  questions.forEach((question) => {
    if (question.options.length !== 3) {
      throw new Error(`${question.id}: expected exactly 3 practice options.`);
    }

    const answerCount = question.options.filter((option) => option.id === question.answerId).length;

    if (answerCount !== 1) {
      throw new Error(`${question.id}: expected exactly one matching answer option.`);
    }

    if (!question.instructionAudio) {
      throw new Error(`${question.id}: expected instruction audio asset.`);
    }
  });

  return questions;
}

export function VocabularyContextPracticeScreen() {
  const [phase, setPhase] = useState<PracticePhase>('question');
  const [currentQuestion, setCurrentQuestion] = useState(selectRandomPracticeQuestion);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [completedInstructionQuestionId, setCompletedInstructionQuestionId] = useState<
    string | null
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

  const isInstructionComplete =
    currentQuestion.instructionAudio == null ||
    completedInstructionQuestionId === currentQuestion.id;
  const remainingCount = phase === 'complete' ? 0 : 1;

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
    setCurrentQuestion(selectRandomPracticeQuestion());
    setFeedback(null);
    setCompletedInstructionQuestionId(null);
    setPhase('question');
  }, []);

  const retryQuestion = useCallback(() => {
    setFeedback(null);
    setCompletedInstructionQuestionId(null);
    setPhase('question');
  }, []);

  const completePractice = useCallback(() => {
    setFeedback(null);
    setPhase('complete');
  }, []);

  const selectOption = useCallback(
    (optionId: string) => {
      if (phase !== 'question' || !isInstructionComplete) {
        return;
      }

      if (optionId === currentQuestion.answerId) {
        setIsFeedbackAudioComplete(false);
        setFeedback({
          audio: PRACTICE_CORRECT_FEEDBACK_AUDIO,
          isCorrect: true,
          message: PRACTICE_CORRECT_FEEDBACK_TEXT,
        });
        setPhase('feedback');
        return;
      }

      setIsFeedbackAudioComplete(false);
      setFeedback({
        audio: PRACTICE_WRONG_FEEDBACK_AUDIO,
        isCorrect: false,
        message: PRACTICE_WRONG_FEEDBACK_TEXT,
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

    if (phase !== 'question' || !currentQuestion.instructionAudio) {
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
      setCompletedInstructionQuestionId(currentQuestion.id);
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
  }, [currentQuestion, phase]);

  useEffect(() => {
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;

    if (phase !== 'feedback' || !feedback?.audio) {
      return undefined;
    }

    const { cleanup, player } = playAudioSourceWithCompletion(feedback.audio, {
      onComplete: () => setIsFeedbackAudioComplete(true),
      warnLabel: 'vocabulary context practice feedback audio',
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
      activeGameId="vocabulary-context"
      areaId="language"
      isAttentionMonitoringActive={false}
      onPracticeExit={phase === 'complete' ? undefined : returnToGame}
      practiceExitLabel="실제 게임으로 갈까요?"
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
        {phase === 'question' ? (
          <View style={styles.questionContent}>
            <View style={styles.promptCard}>
              <Text style={styles.passage}>
                {renderTextWithTargetWord(currentQuestion.passage, currentQuestion.targetWord)}
              </Text>
              <Text style={styles.question}>
                {renderTextWithTargetWord(currentQuestion.question, currentQuestion.targetWord)}
              </Text>
            </View>

            <View style={styles.practiceBoard}>
              <View style={styles.practiceScenePanel}>
                <Image
                  cachePolicy="memory-disk"
                  contentFit="contain"
                  source={currentQuestion.image}
                  style={styles.practiceImage}
                />
              </View>

              <View style={styles.practiceOptionColumn}>
                {currentQuestion.options.map((option, index) => (
                  <Pressable
                    disabled={!isInstructionComplete}
                    key={option.id}
                    onPress={() => selectOption(option.id)}
                    style={({ pressed }) => [
                      styles.optionButton,
                      styles.practiceOptionButton,
                      !isInstructionComplete && styles.optionButtonDisabled,
                      pressed && isInstructionComplete && styles.pressed,
                    ]}
                  >
                    <Text style={styles.optionText}>
                      {index + 1}. {keepKoreanWordsTogether(option.text)}
                    </Text>
                  </Pressable>
                ))}
              </View>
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
                {feedback.isCorrect ? KOREAN_TEXT.correctTitle : KOREAN_TEXT.wrongTitle}
              </Text>
              <Text style={styles.feedbackMessage}>
                {keepKoreanWordsTogether(feedback.message)}
              </Text>
              {feedback.isCorrect ? (
                <Pressable
                  disabled={!isFeedbackAudioComplete}
                  onPress={completePractice}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    !isFeedbackAudioComplete && styles.primaryButtonDisabled,
                    pressed && isFeedbackAudioComplete && styles.pressed,
                  ]}
                >
                  <Text style={styles.primaryButtonText}>{KOREAN_TEXT.completeTitle}</Text>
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
