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
  Pressable,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';

import inferenceSpeakingBackgroundImage from '@/assets/images/inference-speaking/inference-speaking-background.png';
import practiceP01Image from '@/assets/images/inference-speaking/practice-p-01-greeting.png';
import practiceP02Image from '@/assets/images/inference-speaking/practice-p-02-thanks.png';
import practiceP03Image from '@/assets/images/inference-speaking/practice-p-03-sorry.png';
import p01FaceQuestionAudio from '@/assets/sounds/practice/inference-speaking/p-01-face-question.mp3';
import p02FeelingQuestionAudio from '@/assets/sounds/practice/inference-speaking/p-02-feeling-question.mp3';
import p03EventQuestionAudio from '@/assets/sounds/practice/inference-speaking/p-03-event-question.mp3';
import {
  PRACTICE_CORRECT_FEEDBACK_AUDIO,
  PRACTICE_CORRECT_FEEDBACK_TEXT,
  PRACTICE_WRONG_FEEDBACK_AUDIO,
  PRACTICE_WRONG_FEEDBACK_TEXT,
  playAudioSourceWithCompletion,
  stopAndRemoveAudioPlayer,
} from '@/src/shared/audio';
import { keepKoreanWordsTogether } from '@/src/shared/text/koreanLineBreak';
import { PracticeCompletionOverlay } from '@/src/shared/ui';
import { GameLayout } from '@/src/widgets/game-layout';

import { styles } from './InferenceSpeakingPracticeScreen.styles';

type PracticePhase = 'question' | 'feedback' | 'complete';

type PracticeOption = {
  id: string;
  text: string;
};

type PracticeQuestion = {
  answerId: string;
  correctAudio: AudioSource | null;
  explanation: string;
  id: string;
  image: ImageSourcePropType;
  instructionAudio: AudioSource | null;
  options: PracticeOption[];
  question: string;
  wrongAudio: AudioSource | null;
};

type PracticeFeedback = {
  audio: AudioSource | null;
  isCorrect: boolean;
  message: string;
};

const INFERENCE_SPEAKING_GAME_ROUTE = '/games/language/inference-speaking' as Href;

const P01_FACE_QUESTION_AUDIO: AudioSource = p01FaceQuestionAudio;
const P02_FEELING_QUESTION_AUDIO: AudioSource = p02FeelingQuestionAudio;
const P03_EVENT_QUESTION_AUDIO: AudioSource = p03EventQuestionAudio;

const PRACTICE_QUESTIONS: PracticeQuestion[] = [
  {
    answerId: 'happy',
    correctAudio: PRACTICE_CORRECT_FEEDBACK_AUDIO,
    explanation: '활짝 웃는 얼굴을 보면 기뻐 보인다고 생각할 수 있어요.',
    id: 'practice-inference-speaking-p-01',
    image: practiceP01Image,
    instructionAudio: P01_FACE_QUESTION_AUDIO,
    options: [
      { id: 'happy', text: '기뻐 보여요' },
      { id: 'angry', text: '화나 보여요' },
      { id: 'sleepy', text: '졸려 보여요' },
    ],
    question: '아이 얼굴은 어떻게 보여?',
    wrongAudio: PRACTICE_WRONG_FEEDBACK_AUDIO,
  },
  {
    answerId: 'sad',
    correctAudio: PRACTICE_CORRECT_FEEDBACK_AUDIO,
    explanation: '눈물이 나는 모습을 보면 슬퍼 보인다고 생각할 수 있어요.',
    id: 'practice-inference-speaking-p-02',
    image: practiceP02Image,
    instructionAudio: P02_FEELING_QUESTION_AUDIO,
    options: [
      { id: 'excited', text: '신나요' },
      { id: 'sad', text: '슬퍼요' },
      { id: 'hungry', text: '배고파요' },
    ],
    question: '아이 마음은 어떨까?',
    wrongAudio: PRACTICE_WRONG_FEEDBACK_AUDIO,
  },
  {
    answerId: 'fell',
    correctAudio: PRACTICE_CORRECT_FEEDBACK_AUDIO,
    explanation: '친구가 바닥에 앉아 아파 보이면 넘어진 상황이라고 생각할 수 있어요.',
    id: 'practice-inference-speaking-p-03',
    image: practiceP03Image,
    instructionAudio: P03_EVENT_QUESTION_AUDIO,
    options: [
      { id: 'singing', text: '노래해요' },
      { id: 'sleeping', text: '자고 있어요' },
      { id: 'fell', text: '넘어졌어요' },
    ],
    question: '친구에게 무슨 일이 생겼을까?',
    wrongAudio: PRACTICE_WRONG_FEEDBACK_AUDIO,
  },
];
const VALIDATED_PRACTICE_QUESTIONS = validatePracticeQuestions(PRACTICE_QUESTIONS);

const KOREAN_TEXT = {
  area: '언어',
  completeBody:
    '그림을 보고 무슨 일이 일어났는지 잘 생각했어요. 이제 실제 게임에서도 단서를 보고 알맞은 답을 골라봐요.',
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
    throw new Error('InferenceSpeakingPracticeScreen: expected exactly 3 practice questions.');
  }

  questions.forEach((question) => {
    if (question.options.length !== 3) {
      throw new Error(`${question.id}: expected exactly 3 practice options.`);
    }

    const answerCount = question.options.filter((option) => option.id === question.answerId).length;

    if (answerCount !== 1) {
      throw new Error(`${question.id}: expected exactly one matching answer option.`);
    }

    if (!question.instructionAudio || !question.correctAudio || !question.wrongAudio) {
      throw new Error(`${question.id}: expected instruction and feedback audio assets.`);
    }
  });

  return questions;
}

export function InferenceSpeakingPracticeScreen() {
  const [phase, setPhase] = useState<PracticePhase>('question');
  const [currentQuestion, setCurrentQuestion] = useState(selectRandomPracticeQuestion);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [completedInstructionQuestionId, setCompletedInstructionQuestionId] = useState<
    string | null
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

  const isInstructionComplete =
    currentQuestion.instructionAudio == null ||
    completedInstructionQuestionId === currentQuestion.id;
  const remainingCount = phase === 'complete' ? 0 : 1;
  const shouldShowPlayBackground = phase === 'question' || phase === 'feedback';

  const returnToGame = useCallback(() => {
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;
    router.replace(INFERENCE_SPEAKING_GAME_ROUTE);
  }, []);

  const restartPractice = useCallback(() => {
    setCurrentQuestion(selectRandomPracticeQuestion());
    setPhase('question');
    setFeedback(null);
    setSelectedOptionId(null);
    setCompletedInstructionQuestionId(null);
    setIsFeedbackAudioComplete(true);
  }, []);

  const retryQuestion = useCallback(() => {
    setFeedback(null);
    setSelectedOptionId(null);
    setCompletedInstructionQuestionId(null);
    setIsFeedbackAudioComplete(true);
    setPhase('question');
  }, []);

  const completePractice = useCallback(() => {
    setFeedback(null);
    setSelectedOptionId(null);
    setPhase('complete');
  }, []);

  const selectOption = useCallback(
    (optionId: string) => {
      if (phase !== 'question' || !isInstructionComplete) {
        return;
      }

      const isCorrect = optionId === currentQuestion.answerId;
      setSelectedOptionId(optionId);
      setFeedback({
        audio: isCorrect ? currentQuestion.correctAudio : currentQuestion.wrongAudio,
        isCorrect,
        message: isCorrect ? PRACTICE_CORRECT_FEEDBACK_TEXT : PRACTICE_WRONG_FEEDBACK_TEXT,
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
      setCompletedInstructionQuestionId(currentQuestion.id);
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
  }, [currentQuestion, phase]);

  useEffect(() => {
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;

    if (phase !== 'feedback' || feedback?.audio == null) {
      return undefined;
    }

    const { cleanup, player } = playAudioSourceWithCompletion(feedback.audio, {
      onComplete: () => setIsFeedbackAudioComplete(true),
      warnLabel: 'inference speaking practice feedback audio',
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
      activeGameId="inference-speaking"
      areaId="language"
      immersivePlayArea={shouldShowPlayBackground}
      isAttentionMonitoringActive={false}
      onPracticeExit={phase === 'complete' ? undefined : returnToGame}
      practiceExitLabel={KOREAN_TEXT.goToGame}
      questionTimer={undefined}
      remainingQuestionCount={remainingCount}
      showTimer={false}
      softenChrome
      stageBackground={
        shouldShowPlayBackground ? (
          <Image
            cachePolicy="memory-disk"
            contentFit="cover"
            contentPosition="left center"
            priority="high"
            source={inferenceSpeakingBackgroundImage}
            style={styles.backgroundImage}
            transition={0}
          />
        ) : undefined
      }
      stageOverlay={
        phase === 'complete' ? (
          <PracticeCompletionOverlay
            backgroundSource={inferenceSpeakingBackgroundImage}
            onRetry={restartPractice}
            onReturnToGame={returnToGame}
            retryLabel={KOREAN_TEXT.retry}
            returnToGameLabel={KOREAN_TEXT.goToGame}
            title={KOREAN_TEXT.completeTitle}
          />
        ) : undefined
      }
      totalTimer={undefined}
    >
      <View style={styles.container}>
        {(phase === 'question' || phase === 'feedback') ? (
          <View style={styles.questionContent}>
            <View style={styles.contentColumn}>
              <View style={styles.promptCard}>
                <Text style={styles.question}>
                  {keepKoreanWordsTogether(currentQuestion.question)}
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
                  {currentQuestion.options.map((option, index) => {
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
                          styles.practiceOptionButton,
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
                          {index + 1}. {keepKoreanWordsTogether(option.text)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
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
                {feedback.isCorrect ? KOREAN_TEXT.correctTitle : KOREAN_TEXT.wrongTitle}
              </Text>
              <Text style={styles.feedbackMessage}>
                {keepKoreanWordsTogether(feedback.message)}
              </Text>
              <Pressable
                disabled={!isFeedbackAudioComplete}
                onPress={feedback.isCorrect ? completePractice : retryQuestion}
                style={({ pressed }) => [
                  styles.primaryButton,
                  !isFeedbackAudioComplete && styles.primaryButtonDisabled,
                  pressed && isFeedbackAudioComplete && styles.pressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>
                  {feedback.isCorrect ? KOREAN_TEXT.completeTitle : KOREAN_TEXT.tryAgain}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {phase === 'complete' && false ? (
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
      </View>
    </GameLayout>
  );
}
