import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioSource,
  type AudioStatus,
} from 'expo-audio';
import { router, useFocusEffect } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import ravenBoardImage from '@/assets/images/raven/raven_lv3_q20_board.png';
import ravenOption1Image from '@/assets/images/raven/raven_lv3_q20_option_1.png';
import ravenOption2Image from '@/assets/images/raven/raven_lv3_q20_option_2.png';
import ravenOption3Image from '@/assets/images/raven/raven_lv3_q20_option_3.png';
import ravenOption4Image from '@/assets/images/raven/raven_lv3_q20_option_4.png';
import ravenCorrectAudio from '@/assets/sounds/practice/raven-matrices/correct.mp3';
import ravenGuideAudio from '@/assets/sounds/practice/raven-matrices/guide.mp3';
import ravenWrongAudio from '@/assets/sounds/practice/raven-matrices/wrong.mp3';
import { stopAndRemoveAudioPlayer } from '@/src/shared/audio';
import { GameLayout } from '@/src/widgets/game-layout';

import { RavenMatricesPlay } from './RavenMatricesPlay';
import { styles } from './RavenMatricesShared.styles';
import type { RavenMatricesOption, RavenMatricesProblem } from '../model/types';

type PracticePhase = 'question' | 'feedback' | 'complete';

type PracticeFeedback = {
  audio: AudioSource;
  isCorrect: boolean;
  message: string;
  title: string;
};

const RAVEN_MATRICES_GAME_ROUTE = '/games/problem-solving/raven-matrices' as Href;
const CORRECT_CHOICE_ID = 1;
const OPTION_DISPLAY = {
  optionScale: 1,
  placedOffsetX: 0,
  placedOffsetY: 0,
  placedScale: 1.36,
};

const PRACTICE_PROBLEM: RavenMatricesProblem = {
  answerTimeMs: 0,
  boardImage: ravenBoardImage,
  boardImageUrl: 'practice-raven-board',
  difficultyLevel: 1,
  options: [
    createPracticeOption(1, ravenOption1Image, true),
    createPracticeOption(2, ravenOption2Image, false),
    createPracticeOption(3, ravenOption3Image, false),
    createPracticeOption(4, ravenOption4Image, false),
  ],
  questionId: 'practice-raven-matrices-1',
};

const KOREAN_TEXT = {
  completeBody:
    '빈칸에 들어갈 그림을 잘 골랐어요. 이제 게임으로 돌아가서 레이븐 매트릭스를 시작해볼게요.',
  completeTitle: '연습 완료',
  correctMessage: '그림의 규칙을 잘 찾았어요.',
  correctTitle: '맞았어요!',
  goToGame: '게임으로 돌아가기',
  retry: '다시 해보기',
  wrongMessage: '그림들이 어떻게 바뀌는지 다시 보고 알맞은 그림을 골라보세요.',
  wrongTitle: '다시 생각해볼게요',
} as const;

export function RavenMatricesPracticeScreen() {
  const [phase, setPhase] = useState<PracticePhase>('question');
  const [isInstructionComplete, setIsInstructionComplete] = useState(false);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [placedChoiceId, setPlacedChoiceId] = useState<number | null>(null);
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

  const correctOption = useMemo(
    () => PRACTICE_PROBLEM.options.find((option) => option.choiceId === CORRECT_CHOICE_ID),
    [],
  );
  const isInteractionLocked = phase !== 'question' || !isInstructionComplete;

  const returnToGame = useCallback(() => {
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;
    router.replace(RAVEN_MATRICES_GAME_ROUTE);
  }, []);

  const restartPractice = useCallback(() => {
    setPhase('question');
    setIsInstructionComplete(false);
    setFeedback(null);
    setPlacedChoiceId(null);
    setIsFeedbackAudioComplete(true);
  }, []);

  const retryQuestion = useCallback(() => {
    setPhase('question');
    setFeedback(null);
    setPlacedChoiceId(null);
    setIsFeedbackAudioComplete(true);
  }, []);

  const completePractice = useCallback(() => {
    setFeedback(null);
    setPhase('complete');
  }, []);

  const handleOptionSelect = useCallback(
    (option: RavenMatricesOption) => {
      if (isInteractionLocked) {
        return;
      }

      if (option.isAnswer) {
        setPlacedChoiceId(option.choiceId);
        setFeedback({
          audio: ravenCorrectAudio,
          isCorrect: true,
          message: KOREAN_TEXT.correctMessage,
          title: KOREAN_TEXT.correctTitle,
        });
        setIsFeedbackAudioComplete(false);
        setPhase('feedback');
        return;
      }

      setPlacedChoiceId(correctOption?.choiceId ?? null);
      setFeedback({
        audio: ravenWrongAudio,
        isCorrect: false,
        message: KOREAN_TEXT.wrongMessage,
        title: KOREAN_TEXT.wrongTitle,
      });
      setIsFeedbackAudioComplete(false);
      setPhase('feedback');
    },
    [correctOption?.choiceId, isInteractionLocked],
  );

  useEffect(() => {
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;

    if (phase !== 'question' || isInstructionComplete) {
      return undefined;
    }

    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    });

    const player = createAudioPlayer(ravenGuideAudio, {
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

    instructionAudioPlayerRef.current = player;
    player.play();

    return () => {
      subscription.remove();
      if (instructionAudioPlayerRef.current === player) {
        instructionAudioPlayerRef.current = null;
      }
      stopAndRemoveAudioPlayer(player);
    };
  }, [isInstructionComplete, phase]);

  useEffect(() => {
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;

    if (phase !== 'feedback' || !feedback) {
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

    feedbackAudioPlayerRef.current = player;
    player.play();

    return () => {
      subscription.remove();
      if (feedbackAudioPlayerRef.current === player) {
        feedbackAudioPlayerRef.current = null;
      }
      stopAndRemoveAudioPlayer(player);
    };
  }, [feedback, phase]);

  return (
    <GameLayout
      activeGameId="raven-matrices"
      areaId="problem-solving"
      isAttentionMonitoringActive={false}
      isAreaComplete={false}
      onPracticeExit={phase === 'complete' ? undefined : returnToGame}
      practiceExitLabel={KOREAN_TEXT.goToGame}
      questionTimer={undefined}
      remainingQuestionCount={phase === 'complete' ? 0 : 1}
      showTimer={false}
      softenChrome
      totalTimer={undefined}
    >
      {phase !== 'complete' ? (
        <RavenMatricesPlay
          boardImage={PRACTICE_PROBLEM.boardImage}
          currentProblem={PRACTICE_PROBLEM}
          handleOptionSelect={handleOptionSelect}
          introOptionImages={PRACTICE_PROBLEM.options.slice(0, 2).map((option) => option.image)}
          isInteractionLocked={isInteractionLocked}
          isPaused={false}
          isPreparingAssets={false}
          isSessionComplete={false}
          layoutTimer={{
            question: { durationMs: null, isRunning: false, resetKey: 'practice-raven-question' },
            total: { durationMs: null, isRunning: false, resetKey: 'practice-raven-total' },
          }}
          pauseGame={() => undefined}
          phase="play"
          placedChoiceId={placedChoiceId}
          remainingQuestionCount={1}
          resumeGame={() => undefined}
          showInstruction={false}
          startGame={restartPractice}
        />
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
              <Text style={styles.startButtonText}>{KOREAN_TEXT.goToGame}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </GameLayout>
  );
}

function createPracticeOption(
  choiceId: number,
  image: RavenMatricesOption['image'],
  isAnswer: boolean,
): RavenMatricesOption {
  return {
    choiceId,
    image,
    isAnswer,
    optionDisplay: OPTION_DISPLAY,
    optionIndex: choiceId,
  };
}
