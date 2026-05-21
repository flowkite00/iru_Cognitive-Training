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
import {
  Pressable,
  Text,
  View,
  type ImageSourcePropType,
  type LayoutChangeEvent,
} from 'react-native';

import practiceP01Image from '@/assets/images/situational-speaking/practice/p-01-rabbit-hurt-knee.png';
import practiceP02Image from '@/assets/images/situational-speaking/practice/p-02-panda-dropped-icecream.png';
import practiceP03Image from '@/assets/images/situational-speaking/practice/p-03-squirrel-lost-balloon.png';
import situationalSpeakingBackgroundImage from '@/assets/images/situational-speaking/situational-speaking-background.png';
import practiceP01GuideAudio from '@/assets/sounds/practice/situational-speaking/p-01-rabbit-hurt-knee-guide.mp3';
import practiceP02GuideAudio from '@/assets/sounds/practice/situational-speaking/p-02-panda-dropped-icecream-guide.mp3';
import practiceP03GuideAudio from '@/assets/sounds/practice/situational-speaking/p-03-squirrel-lost-balloon-guide.mp3';
import situationQuestionPromptAudio from '@/assets/sounds/situational-speaking/situation-question-talking.mp3';
import {
  PRACTICE_CORRECT_FEEDBACK_AUDIO,
  PRACTICE_CORRECT_FEEDBACK_TEXT,
  PRACTICE_WRONG_FEEDBACK_AUDIO,
  PRACTICE_WRONG_FEEDBACK_TEXT,
  playAudioSourceWithCompletion,
  stopAndRemoveAudioPlayer,
} from '@/src/shared/audio';
import { keepKoreanWordsTogether } from '@/src/shared/text/koreanLineBreak';
import { ImageMountGate, PracticeCompletionOverlay } from '@/src/shared/ui';
import { GameLayout } from '@/src/widgets/game-layout';

import { styles } from './SituationalSpeakingShared.styles';

type GameSize = {
  height: number;
  width: number;
};

type ResponsiveStyles = ReturnType<typeof createResponsiveStyles>;

type PracticePhase = 'listen' | 'input' | 'feedback' | 'complete';

type PracticeChoice = {
  id: string;
  isCorrect: boolean;
  kind: 'correct' | 'offTopic' | 'hurtful';
  text: string;
};

type PracticeProblem = {
  choices: PracticeChoice[];
  correctText: string;
  guideAudio: AudioSource;
  id: string;
  image: ImageSourcePropType;
  speakerLine: string;
  situation: string;
};

type PracticeFeedback = {
  isCorrect: boolean;
  message: string;
  title: string;
};

type PracticeChoiceCardProps = {
  choice: PracticeChoice;
  disabled: boolean;
  index: number;
  isSelected: boolean;
  onPress: (choice: PracticeChoice) => void;
  responsiveStyles: ResponsiveStyles;
};

const SITUATIONAL_GAME_ROUTE = '/games/language/situational-speaking' as Href;
const AUDIO_FALLBACK_MS = 15000;
const PRACTICE_P01_GUIDE_AUDIO: AudioSource = practiceP01GuideAudio;
const PRACTICE_P02_GUIDE_AUDIO: AudioSource = practiceP02GuideAudio;
const PRACTICE_P03_GUIDE_AUDIO: AudioSource = practiceP03GuideAudio;
const QUESTION_PROMPT_AUDIO: AudioSource = situationQuestionPromptAudio;

const PRACTICE_PROBLEMS: PracticeProblem[] = [
  {
    choices: [
      {
        id: 'p01-comfort',
        isCorrect: true,
        kind: 'correct',
        text: '많이 아프지? 내가 선생님을 불러올게.',
      },
      {
        id: 'p01-off-topic',
        isCorrect: false,
        kind: 'offTopic',
        text: '와, 저기 풍선이 엄청 많다!',
      },
      {
        id: 'p01-hurtful',
        isCorrect: false,
        kind: 'hurtful',
        text: '그렇게 뛰더니 꼴좋다.',
      },
    ],
    correctText: '많이 아프지? 내가 선생님을 불러올게.',
    guideAudio: PRACTICE_P01_GUIDE_AUDIO,
    id: 'p-01',
    image: practiceP01Image,
    speakerLine: '아야! 무릎에서 피가 나.',
    situation:
      '토끼가 무릎을 다쳐 “아야! 무릎에서 피가 나.”라고 했어요. 어떤 말을 하면 좋을까요?',
  },
  {
    choices: [
      {
        id: 'p02-off-topic',
        isCorrect: false,
        kind: 'offTopic',
        text: '아이스크림 가게 간판이 빨간색이네.',
      },
      {
        id: 'p02-empathy',
        isCorrect: true,
        kind: 'correct',
        text: '속상하겠다. 같이 새로 받을 수 있는지 물어보자.',
      },
      {
        id: 'p02-hurtful',
        isCorrect: false,
        kind: 'hurtful',
        text: '네가 조심 안 해서 그런 거야.',
      },
    ],
    correctText: '속상하겠다. 같이 새로 받을 수 있는지 물어보자.',
    guideAudio: PRACTICE_P02_GUIDE_AUDIO,
    id: 'p-02',
    image: practiceP02Image,
    speakerLine: '내 아이스크림이 바닥에 떨어졌어.',
    situation:
      '판다가 아이스크림을 떨어뜨려 “내 아이스크림이 바닥에 떨어졌어.”라고 했어요. 어떤 말을 하면 좋을까요?',
  },
  {
    choices: [
      {
        id: 'p03-off-topic',
        isCorrect: false,
        kind: 'offTopic',
        text: '구름 모양이 솜사탕 같아.',
      },
      {
        id: 'p03-hurtful',
        isCorrect: false,
        kind: 'hurtful',
        text: '그 작은 풍선 하나로 왜 울어?',
      },
      {
        id: 'p03-comfort',
        isCorrect: true,
        kind: 'correct',
        text: '정말 아쉽겠다. 내가 옆에 같이 있어줄게.',
      },
    ],
    correctText: '정말 아쉽겠다. 내가 옆에 같이 있어줄게.',
    guideAudio: PRACTICE_P03_GUIDE_AUDIO,
    id: 'p-03',
    image: practiceP03Image,
    speakerLine: '내 풍선이 하늘로 날아가 버렸어.',
    situation:
      '다람쥐가 풍선을 놓쳐 “내 풍선이 하늘로 날아가 버렸어.”라고 했어요. 어떤 말을 하면 좋을까요?',
  },
];
const VALIDATED_PRACTICE_PROBLEMS = validatePracticeProblems(PRACTICE_PROBLEMS);

const KOREAN_TEXT = {
  completeBody:
    '상황에 맞는 말을 잘 골랐어요. 이제 게임으로 돌아가서 상황에 어울리는 말을 골라볼게요.',
  completeTitle: '연습 완료',
  correctMessage: '잘했어요. 상황에 어울리는 따뜻한 말을 골랐어요.',
  correctTitle: '잘했어요!',
  guide: '상황에 어울리는 말을 골라 눌러봐요.',
  retry: '다시 해보기',
  returnToGame: '게임으로 돌아가기',
  wrongMessage: '다시 해볼게요. 친구의 마음에 어울리는 말을 골라봐요.',
  wrongTitle: '다시 해볼게요',
} as const;

function selectRandomPracticeProblem() {
  const index = Math.floor(Math.random() * VALIDATED_PRACTICE_PROBLEMS.length);

  return VALIDATED_PRACTICE_PROBLEMS[index];
}

function validatePracticeProblems(problems: PracticeProblem[]) {
  if (problems.length !== 3) {
    throw new Error('SituationalSpeakingPracticeScreen: expected exactly 3 practice problems.');
  }

  problems.forEach((problem) => {
    if (problem.choices.length !== 3) {
      throw new Error(`${problem.id}: expected exactly 3 practice choices.`);
    }

    const correctChoices = problem.choices.filter((choice) => choice.isCorrect);

    if (correctChoices.length !== 1) {
      throw new Error(`${problem.id}: expected exactly one correct practice choice.`);
    }

    if (correctChoices[0]?.text !== problem.correctText) {
      throw new Error(`${problem.id}: correctText must match the correct choice text.`);
    }

    if (!problem.guideAudio) {
      throw new Error(`${problem.id}: expected guide audio asset.`);
    }
  });

  return problems;
}

export function SituationalSpeakingPracticeScreen() {
  const [practiceProblem, setPracticeProblem] = useState(selectRandomPracticeProblem);
  const [phase, setPhase] = useState<PracticePhase>('listen');
  const [selectedChoice, setSelectedChoice] = useState<PracticeChoice | null>(null);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [isFeedbackAudioComplete, setIsFeedbackAudioComplete] = useState(true);
  const audioPlayerRef = useRef<AudioPlayer | null>(null);
  const audioSubscriptionRef = useRef<ReturnType<AudioPlayer['addListener']> | null>(null);
  const feedbackAudioPlayerRef = useRef<AudioPlayer | null>(null);

  useFocusEffect(
    useCallback(() => {
      return () => {
        audioSubscriptionRef.current?.remove();
        audioSubscriptionRef.current = null;
        stopAndRemoveAudioPlayer(audioPlayerRef.current);
        audioPlayerRef.current = null;
        stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
        feedbackAudioPlayerRef.current = null;
      };
    }, []),
  );

    const [gameSize, setGameSize] = useState<GameSize>({ height: 0, width: 0 });
  const responsiveStyles = useMemo(() => createResponsiveStyles(gameSize), [gameSize]);

  const handleGameLayout = useCallback((event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;
    const nextHeight = Math.round(height);
    const nextWidth = Math.round(width);

    setGameSize((current) =>
      current.height === nextHeight && current.width === nextWidth
        ? current
        : { height: nextHeight, width: nextWidth },
    );
  }, []);

  const isInputLocked = phase !== 'input';

  const returnToGame = useCallback(() => {
    audioSubscriptionRef.current?.remove();
    audioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(audioPlayerRef.current);
    audioPlayerRef.current = null;
    stopAndRemoveAudioPlayer(feedbackAudioPlayerRef.current);
    feedbackAudioPlayerRef.current = null;
    router.replace(SITUATIONAL_GAME_ROUTE);
  }, []);

  const restartPractice = useCallback(() => {
    setPracticeProblem(selectRandomPracticeProblem());
    setSelectedChoice(null);
    setFeedback(null);
    setIsFeedbackAudioComplete(true);
    setPhase('listen');
  }, []);

  const completePractice = useCallback(() => {
    setFeedback(null);
    setPhase('complete');
  }, []);

  const retryPractice = useCallback(() => {
    setSelectedChoice(null);
    setFeedback(null);
    setIsFeedbackAudioComplete(true);
    setPhase('listen');
  }, []);

  const selectChoice = useCallback(
    (choice: PracticeChoice) => {
      if (isInputLocked) {
        return;
      }

      setSelectedChoice(choice);
      setIsFeedbackAudioComplete(false);
      setFeedback({
        isCorrect: choice.isCorrect,
        message: choice.isCorrect ? PRACTICE_CORRECT_FEEDBACK_TEXT : PRACTICE_WRONG_FEEDBACK_TEXT,
        title: choice.isCorrect ? PRACTICE_CORRECT_FEEDBACK_TEXT : PRACTICE_WRONG_FEEDBACK_TEXT,
      });
      setPhase('feedback');
    },
    [isInputLocked],
  );

  const handleChoicePress = useCallback(
    (choice: PracticeChoice) => {
      if (isInputLocked || selectedChoice) {
        return;
      }

      selectChoice(choice);
    },
    [isInputLocked, selectChoice, selectedChoice],
  );

  useEffect(() => {
    audioSubscriptionRef.current?.remove();
    audioSubscriptionRef.current = null;
    stopAndRemoveAudioPlayer(audioPlayerRef.current);
    audioPlayerRef.current = null;

    if (phase !== 'listen' || !practiceProblem.guideAudio) {
      if (phase === 'listen') {
        const timeout = setTimeout(() => setPhase('input'), 0);
        return () => clearTimeout(timeout);
      }
      return undefined;
    }

    const audioQueue = [practiceProblem.guideAudio, QUESTION_PROMPT_AUDIO];
    let audioIndex = 0;
    let isCleanedUp = false;
    let fallbackTimeout: ReturnType<typeof setTimeout> | null = null;

    const cleanupCurrentAudio = () => {
      if (fallbackTimeout) {
        clearTimeout(fallbackTimeout);
        fallbackTimeout = null;
      }
      audioSubscriptionRef.current?.remove();
      audioSubscriptionRef.current = null;
      stopAndRemoveAudioPlayer(audioPlayerRef.current);
      audioPlayerRef.current = null;
    };

    const completeListening = () => {
      if (isCleanedUp) {
        return;
      }

      setPhase('input');
    };

    const playNextAudio = () => {
      if (isCleanedUp) {
        return;
      }

      cleanupCurrentAudio();

      const audioSource = audioQueue[audioIndex];
      audioIndex += 1;

      if (!audioSource) {
        completeListening();
        return;
      }

      const player = createAudioPlayer(audioSource, {
        downloadFirst: true,
        keepAudioSessionActive: true,
        updateInterval: 200,
      });

      audioSubscriptionRef.current = player.addListener(
        'playbackStatusUpdate',
        (status: AudioStatus) => {
          if (
            status.didJustFinish ||
            (status.duration > 0 && status.currentTime >= status.duration)
          ) {
            playNextAudio();
          }
        },
      );
      audioPlayerRef.current = player;
      player.play();
      fallbackTimeout = setTimeout(playNextAudio, AUDIO_FALLBACK_MS);
    };

    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    });
    playNextAudio();

    return () => {
      isCleanedUp = true;
      cleanupCurrentAudio();
    };
  }, [phase, practiceProblem.guideAudio]);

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
        warnLabel: 'situational speaking practice feedback audio',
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

  return (
    <GameLayout
      activeGameId="situational-speaking"
      areaId="language"
      guideTextOverride={KOREAN_TEXT.guide}
      immersivePlayArea={phase !== 'complete'}
      isAttentionMonitoringActive={false}
      isAreaComplete={false}
      onPracticeExit={phase === 'complete' ? undefined : returnToGame}
      practiceExitLabel={KOREAN_TEXT.returnToGame}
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
            source={situationalSpeakingBackgroundImage}
            style={styles.backgroundImage}
            transition={0}
          />
        ) : undefined
      }
      stageOverlay={
        phase === 'complete' ? (
          <PracticeCompletionOverlay
            backgroundSource={situationalSpeakingBackgroundImage}
            onRetry={restartPractice}
            onReturnToGame={returnToGame}
            retryLabel={KOREAN_TEXT.retry}
            returnToGameLabel={KOREAN_TEXT.returnToGame}
            title={KOREAN_TEXT.completeTitle}
          />
        ) : undefined
      }
      totalTimer={undefined}
    >
      {phase === 'complete' && false ? (
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>언어</Text>
          <Text style={styles.title}>{KOREAN_TEXT.completeTitle}</Text>
          <Text style={styles.description}>{KOREAN_TEXT.completeBody}</Text>
          <View style={styles.actionRow}>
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
      ) : (
        <ImageMountGate
          collapsable={false}
          onLayout={handleGameLayout}
          source={situationalSpeakingBackgroundImage}
          style={[styles.gameShell, responsiveStyles.gameShell]}
        >
          <View style={[styles.board, responsiveStyles.board]}>
            <View style={[styles.dialogGrid, responsiveStyles.dialogGrid]}>
              <View style={[styles.dialogColumn, responsiveStyles.dialogColumn]}>
                <View style={[styles.speechBubble, responsiveStyles.speechBubble]}>
                  <View style={[styles.speechBadge, responsiveStyles.speechBadge]}>
                    <Text style={[styles.speechBadgeText, responsiveStyles.speechBadgeText]}>A</Text>
                  </View>
                  <Text style={[styles.speechText, responsiveStyles.speechText]}>
                    {keepKoreanWordsTogether(practiceProblem.speakerLine)}
                  </Text>
                </View>

                <View style={styles.scenePanel}>
                  <Image
                    cachePolicy="memory-disk"
                    contentFit="contain"
                    source={practiceProblem.image}
                    style={styles.sceneImage}
                  />
                </View>
              </View>

              <View style={[styles.dialogColumn, responsiveStyles.dialogColumn]}>
                <View
                  style={[
                    styles.speechBubble,
                    responsiveStyles.speechBubble,
                    styles.dropBubble,
                    selectedChoice && styles.dropBubbleFilled,
                  ]}
                >
                  <View style={[styles.speechBadge, responsiveStyles.speechBadge, styles.bSpeechBadge]}>
                    <Text style={[styles.speechBadgeText, responsiveStyles.speechBadgeText]}>B</Text>
                  </View>
                  <Text
                    style={[
                      selectedChoice ? styles.speechText : styles.dropPlaceholder,
                      selectedChoice ? responsiveStyles.speechText : responsiveStyles.dropPlaceholder,
                    ]}
                  >
                    {selectedChoice ? keepKoreanWordsTogether(selectedChoice.text) : '?'}
                  </Text>
                </View>

                <View style={[styles.choiceColumn, responsiveStyles.choiceColumn]}>
                  {practiceProblem.choices.map((choice, index) => (
                    <PracticeChoiceCard
                      choice={choice}
                      disabled={isInputLocked}
                      index={index}
                      isSelected={selectedChoice?.id === choice.id}
                      key={choice.id}
                      onPress={handleChoicePress}
                      responsiveStyles={responsiveStyles}
                    />
                  ))}
                </View>
              </View>
            </View>

            {phase === 'feedback' && feedback ? (
              <View style={styles.feedbackOverlay}>
                <View
                  style={[
                    styles.feedbackPanel,
                    feedback.isCorrect ? styles.feedbackPanelCorrect : styles.feedbackPanelWrong,
                  ]}
                >
                  <Text
                    style={[
                      styles.feedbackTitle,
                      feedback.isCorrect
                        ? styles.feedbackTitleCorrect
                        : styles.feedbackTitleWrong,
                    ]}
                  >
                    {feedback.title}
                  </Text>
                  <Text style={styles.feedbackMessage}>{feedback.message}</Text>
                  <Pressable
                    disabled={!isFeedbackAudioComplete}
                    onPress={feedback.isCorrect ? completePractice : retryPractice}
                    style={({ pressed }) => [
                      styles.startButton,
                      !isFeedbackAudioComplete && styles.startButtonDisabled,
                      pressed && isFeedbackAudioComplete && styles.buttonPressed,
                    ]}
                  >
                    <Text style={styles.startButtonText}>
                      {feedback.isCorrect ? KOREAN_TEXT.completeTitle : KOREAN_TEXT.retry}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        </ImageMountGate>
      )}
    </GameLayout>
  );
}

function PracticeChoiceCard({

  choice,
  disabled,
  index,
  isSelected,
  onPress,
  responsiveStyles,
}: PracticeChoiceCardProps & { responsiveStyles: ResponsiveStyles }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected: isSelected }}
      disabled={disabled}
      onPress={() => onPress(choice)}
      style={({ pressed }) => [
        styles.choiceCard,
        responsiveStyles.choiceCard,
        isSelected && styles.choiceCardSelected,
        disabled && styles.choiceCardDisabled,
        pressed && !disabled && styles.choiceCardDragging,
      ]}
    >
      <Text style={[styles.choiceText, responsiveStyles.choiceText]}>
        {index + 1}. {keepKoreanWordsTogether(choice.text)}
      </Text>
    </Pressable>
  );
}

const RESPONSIVE_BASE_WIDTH = 960;
const RESPONSIVE_BASE_HEIGHT = 460;
const MIN_UI_SCALE = 0.68;
const MAX_UI_SCALE = 1.16;

function createResponsiveStyles(size: GameSize) {
  const availableWidth = Math.max(size.width - 20, 1);
  const availableHeight = Math.max(size.height - 20, 1);
  const rawScale =
    size.width > 0 && size.height > 0
      ? Math.min(availableWidth / RESPONSIVE_BASE_WIDTH, availableHeight / RESPONSIVE_BASE_HEIGHT)
      : 1;
  const scale = clamp(rawScale, MIN_UI_SCALE, MAX_UI_SCALE);

  return {
    board: {
      borderRadius: scaleValue(26, scale),
      padding: scaleValue(18, scale),
    },
    choiceCard: {
      borderRadius: scaleValue(22, scale),
      borderWidth: Math.max(1, scaleValue(2, scale)),
      minHeight: scaleValue(86, scale),
      paddingHorizontal: scaleValue(22, scale),
      paddingVertical: scaleValue(14, scale),
      shadowRadius: scaleValue(8, scale),
    },
    choiceColumn: {
      paddingVertical: scaleValue(2, scale),
    },
    choiceText: {
      fontSize: scaleValue(22, scale),
      lineHeight: scaleValue(31, scale),
    },
    dialogColumn: {
      gap: scaleValue(14, scale),
    },
    dialogGrid: {
      gap: scaleValue(18, scale),
    },
    dropPlaceholder: {
      fontSize: scaleValue(40, scale),
      lineHeight: scaleValue(46, scale),
    },
    gameShell: {
      padding: scaleValue(10, scale),
    },
    speechBadge: {
      height: scaleValue(42, scale),
      marginRight: scaleValue(12, scale),
      width: scaleValue(42, scale),
    },
    speechBadgeText: {
      fontSize: scaleValue(22, scale),
    },
    speechBubble: {
      borderRadius: scaleValue(20, scale),
      borderWidth: Math.max(1, scaleValue(2, scale)),
      minHeight: scaleValue(104, scale),
      paddingHorizontal: scaleValue(20, scale),
      paddingVertical: scaleValue(16, scale),
      shadowRadius: scaleValue(8, scale),
    },
    speechText: {
      fontSize: scaleValue(20, scale),
      lineHeight: scaleValue(28, scale),
    },
  };
}

function scaleValue(value: number, scale: number) {
  return Math.round(value * scale);
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}
