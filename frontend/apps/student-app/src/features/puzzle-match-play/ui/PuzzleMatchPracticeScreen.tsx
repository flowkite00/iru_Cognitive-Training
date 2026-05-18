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
import { Pressable, Text, View } from 'react-native';

import puzzleMatchBackgroundImage from '@/assets/images/puzzle/puzzle-match-background.png';
import puzzleBoardImage from '@/assets/images/puzzle/퍼즐형 3단계 20번 문제.png';
import puzzleOption1Image from '@/assets/images/puzzle/퍼즐형 3단계 20번 선택지1(정답).png';
import puzzleOption2Image from '@/assets/images/puzzle/퍼즐형 3단계 20번 선택지2.png';
import puzzleOption3Image from '@/assets/images/puzzle/퍼즐형 3단계 20번 선택지3.png';
import puzzleOption4Image from '@/assets/images/puzzle/퍼즐형 3단계 20번 선택지4.png';
import puzzleGuideAudio from '@/assets/sounds/practice/puzzle-match/guide.mp3';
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

import { PuzzleMatchPlay } from './PuzzleMatchPlay';
import { styles } from './PuzzleMatchShared.styles';
import type { PuzzleMatchOption, PuzzleMatchProblem } from '../model/types';

type PracticePhase = 'question' | 'feedback' | 'complete';

type PracticeFeedback = {
  audio: AudioSource;
  isCorrect: boolean;
  message: string;
  title: string;
};

const PUZZLE_MATCH_GAME_ROUTE = '/games/problem-solving/puzzle-match' as Href;
const INSTRUCTION_AUDIO_FALLBACK_MS = 6000;
const PRACTICE_PROBLEM: PuzzleMatchProblem = {
  answerTimeMs: 0,
  boardImage: puzzleBoardImage,
  boardImageUrl: 'practice-puzzle-board',
  difficultyLevel: 1,
  options: [
    createPracticeOption(1, puzzleOption1Image, true),
    createPracticeOption(2, puzzleOption2Image, false),
    createPracticeOption(3, puzzleOption3Image, false),
    createPracticeOption(4, puzzleOption4Image, false),
  ],
  questionId: 'practice-puzzle-match-1',
};

const KOREAN_TEXT = {
  completeBody: '빈칸에 맞는 퍼즐 조각을 잘 찾았어요. 이제 실제 게임으로 돌아가서 풀어볼 수 있어요.',
  completeTitle: '연습 완료',
  correctMessage: '맞아요. 빈칸에 들어갈 알맞은 조각을 잘 찾았어요.',
  correctTitle: '맞았어요!',
  goToGame: '게임으로 돌아가기',
  guide: '퍼즐 조각을 보고 같은 모양을 찾아요.',
  retry: '다시 해보기',
  retryAction: '다시 풀어보기',
  wrongMessage: '다시 생각해볼게요. 빈칸 모양을 보고 알맞은 조각을 찾아보세요.',
  wrongTitle: '다시 생각해볼게요',
} as const;

export function PuzzleMatchPracticeScreen() {
  const [phase, setPhase] = useState<PracticePhase>('question');
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [isInstructionComplete, setIsInstructionComplete] = useState(false);
  const [isFeedbackAudioComplete, setIsFeedbackAudioComplete] = useState(true);
  const [selectedChoiceId, setSelectedChoiceId] = useState<number | null>(null);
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

  const isInteractionLocked = phase !== 'question' || !isInstructionComplete;

  const returnToGame = useCallback(() => {
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;
    router.replace(PUZZLE_MATCH_GAME_ROUTE);
  }, []);

  const restartPractice = useCallback(() => {
    setPhase('question');
    setFeedback(null);
    setIsInstructionComplete(false);
    setIsFeedbackAudioComplete(true);
    setSelectedChoiceId(null);
  }, []);

  const retryQuestion = useCallback(() => {
    setPhase('question');
    setFeedback(null);
    setIsInstructionComplete(false);
    setIsFeedbackAudioComplete(true);
    setSelectedChoiceId(null);
  }, []);

  const completePractice = useCallback(() => {
    setFeedback(null);
    setPhase('complete');
  }, []);

  const handleOptionSelect = useCallback(
    (option: PuzzleMatchOption) => {
      if (isInteractionLocked) {
        return;
      }

      if (option.isAnswer) {
        setSelectedChoiceId(option.choiceId);
        setFeedback({
          audio: PRACTICE_CORRECT_FEEDBACK_AUDIO,
          isCorrect: true,
          message: PRACTICE_CORRECT_FEEDBACK_TEXT,
          title: PRACTICE_CORRECT_FEEDBACK_TEXT,
        });
        setIsFeedbackAudioComplete(false);
        setPhase('feedback');
        return;
      }

      setSelectedChoiceId(option.choiceId);
      setFeedback({
        audio: PRACTICE_WRONG_FEEDBACK_AUDIO,
        isCorrect: false,
        message: PRACTICE_WRONG_FEEDBACK_TEXT,
        title: PRACTICE_WRONG_FEEDBACK_TEXT,
      });
      setIsFeedbackAudioComplete(false);
      setPhase('feedback');
    },
    [isInteractionLocked],
  );

  useEffect(() => {
    stopAndRemoveAudioPlayer(instructionAudioPlayerRef.current);
    instructionAudioPlayerRef.current = null;

    if (phase !== 'question') {
      return undefined;
    }

    const player = createAudioPlayer(puzzleGuideAudio, {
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
        console.warn('[student-app] failed to prepare puzzle match guide audio', error);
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

    const { cleanup, player } = playAudioSourceWithCompletion(feedback.audio, {
      onComplete: () => setIsFeedbackAudioComplete(true),
      warnLabel: 'puzzle match practice feedback audio',
    });
    feedbackAudioPlayerRef.current = player;

    return () => {
      if (feedbackAudioPlayerRef.current === player) {
        feedbackAudioPlayerRef.current = null;
      }
      cleanup();
    };
  }, [feedback, phase]);

  return (
    <GameLayout
      activeGameId="puzzle-match"
      areaId="problem-solving"
      guideTextOverride={KOREAN_TEXT.guide}
      immersivePlayArea={phase !== 'complete'}
      isAttentionMonitoringActive={false}
      isAreaComplete={false}
      onPracticeExit={phase === 'complete' ? undefined : returnToGame}
      practiceExitLabel={KOREAN_TEXT.goToGame}
      questionTimer={undefined}
      remainingQuestionCount={phase === 'complete' ? 0 : 1}
      showTimer={false}
      softenChrome
      stageBackground={
        phase !== 'complete' ? (
          <Image
            cachePolicy="memory-disk"
            contentFit="cover"
            priority="high"
            source={puzzleMatchBackgroundImage}
            style={styles.backgroundImage}
            transition={0}
          />
        ) : undefined
      }
      stageOverlay={
        phase === 'complete' ? (
          <PracticeCompletionOverlay
            backgroundSource={puzzleMatchBackgroundImage}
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
      {phase !== 'complete' ? (
        <PuzzleMatchPlay
          boardImage={PRACTICE_PROBLEM.boardImage}
          currentProblem={PRACTICE_PROBLEM}
          handleOptionSelect={handleOptionSelect}
          introOptionImages={PRACTICE_PROBLEM.options.slice(0, 2).map((option) => option.image)}
          isInteractionLocked={isInteractionLocked}
          isPaused={false}
          isPreparingAssets={false}
          isSessionComplete={false}
          layoutTimer={{
            question: { durationMs: null, isRunning: false, resetKey: 'practice-puzzle-question' },
            total: { durationMs: null, isRunning: false, resetKey: 'practice-puzzle-total' },
          }}
          pauseGame={() => undefined}
          phase="play"
          remainingQuestionCount={1}
          resumeGame={() => undefined}
          selectedChoiceId={selectedChoiceId}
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
                {feedback.isCorrect ? KOREAN_TEXT.completeTitle : KOREAN_TEXT.retryAction}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {phase === 'complete' && false ? (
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
  image: PuzzleMatchOption['image'],
  isAnswer: boolean,
): PuzzleMatchOption {
  return {
    choiceId,
    image,
    isAnswer,
    optionIndex: choiceId,
    optionScale: 1,
  };
}
