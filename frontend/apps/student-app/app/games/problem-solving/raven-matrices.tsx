import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';

import { getTrainingArea, getTrainingGame } from '@/src/entities/training-game';

const TOTAL_TIME_SECONDS = 300;
const TILE_SIZE = 116;
const TILE_GAP = 10;
const BOARD_FRAME_SIZE = TILE_SIZE * 3 + TILE_GAP * 2 + 36;
const OPTION_TILE_SIZE = Math.floor((BOARD_FRAME_SIZE - TILE_GAP) / 2);
const OPTION_FRAME_WIDTH = OPTION_TILE_SIZE * 2 + TILE_GAP;
const ADVANCE_DELAY_MS = 450;

const BOARD_IMAGE = require('../../../assets/images/raven/raven_lv3_q20_board.png');
const OPTION_1_IMAGE = require('../../../assets/images/raven/raven_lv3_q20_option_1.png');
const OPTION_2_IMAGE = require('../../../assets/images/raven/raven_lv3_q20_option_2.png');
const OPTION_3_IMAGE = require('../../../assets/images/raven/raven_lv3_q20_option_3.png');
const OPTION_4_IMAGE = require('../../../assets/images/raven/raven_lv3_q20_option_4.png');

type MockOption = {
  choiceId: number;
  image: number;
  isAnswer: boolean;
  optionDisplay: {
    optionScale: number;
    placedOffsetX: number;
    placedOffsetY: number;
    placedScale: number;
  };
  optionIndex: number;
};

type MockProblem = {
  boardImage: number;
  options: MockOption[];
  questionId: string;
};

type TrialResult = {
  isCorrect: boolean;
  questionId: string;
  responseTimeMs: number;
  selectedOptionId: number;
};

type RavenPhase = 'intro' | 'play';

const MOCK_PROBLEMS: MockProblem[] = Array.from({ length: 3 }, (_, index) => ({
  boardImage: BOARD_IMAGE,
  options: [
    {
      choiceId: index * 10 + 101,
      image: OPTION_1_IMAGE,
      isAnswer: true,
      optionDisplay: {
        optionScale: 0.78,
        placedOffsetX: 0,
        placedOffsetY: 0,
        placedScale: 1.36,
      },
      optionIndex: 1,
    },
    {
      choiceId: index * 10 + 102,
      image: OPTION_2_IMAGE,
      isAnswer: false,
      optionDisplay: {
        optionScale: 0.78,
        placedOffsetX: -2,
        placedOffsetY: -2,
        placedScale: 1.34,
      },
      optionIndex: 2,
    },
    {
      choiceId: index * 10 + 103,
      image: OPTION_3_IMAGE,
      isAnswer: false,
      optionDisplay: {
        optionScale: 0.78,
        placedOffsetX: -4,
        placedOffsetY: 2,
        placedScale: 1.42,
      },
      optionIndex: 3,
    },
    {
      choiceId: index * 10 + 104,
      image: OPTION_4_IMAGE,
      isAnswer: false,
      optionDisplay: {
        optionScale: 0.78,
        placedOffsetX: -1,
        placedOffsetY: 0,
        placedScale: 1.38,
      },
      optionIndex: 4,
    },
  ],
  questionId: `mock-question-${index + 1}`,
}));

export default function RavenMatricesScreen() {
  const [phase, setPhase] = useState<RavenPhase>('intro');
  const [currentProblemIndex, setCurrentProblemIndex] = useState(0);
  const [placedChoiceId, setPlacedChoiceId] = useState<number | null>(null);
  const [trialResults, setTrialResults] = useState<TrialResult[]>([]);
  const [isInteractionLocked, setIsInteractionLocked] = useState(false);

  const area = getTrainingArea('problem-solving');
  const activeGame = getTrainingGame('problem-solving', 'raven-matrices');
  const currentProblem = MOCK_PROBLEMS[currentProblemIndex];
  const remainingQuestionCount = MOCK_PROBLEMS.length - currentProblemIndex;
  const solvedQuestionCount = currentProblemIndex;
  const timeProgress = 1 - solvedQuestionCount / MOCK_PROBLEMS.length;
  const questionStartedAtRef = useRef(Date.now());
  const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);

      return () => subscription.remove();
    }, []),
  );

  useEffect(() => {
    if (!activeGame) {
      router.replace('/');
    }
  }, [activeGame]);

  useEffect(() => {
    questionStartedAtRef.current = Date.now();
    setPlacedChoiceId(null);
    setIsInteractionLocked(false);
  }, [currentProblemIndex]);

  useEffect(() => {
    return () => {
      if (advanceTimeoutRef.current) {
        clearTimeout(advanceTimeoutRef.current);
      }
    };
  }, []);

  const handleOptionSelect = useCallback(
    (option: MockOption) => {
      if (phase !== 'play' || isInteractionLocked) {
        return;
      }

      setIsInteractionLocked(true);
      setPlacedChoiceId(option.choiceId);
      setTrialResults((previous) => [
        ...previous,
        {
          isCorrect: option.isAnswer,
          questionId: currentProblem.questionId,
          responseTimeMs: Date.now() - questionStartedAtRef.current,
          selectedOptionId: option.choiceId,
        },
      ]);

      advanceTimeoutRef.current = setTimeout(() => {
        setCurrentProblemIndex((previous) => {
          if (previous >= MOCK_PROBLEMS.length - 1) {
            return previous;
          }

          return previous + 1;
        });
      }, ADVANCE_DELAY_MS);
    },
    [currentProblem.questionId, isInteractionLocked, phase],
  );

  const startGame = useCallback(() => {
    if (advanceTimeoutRef.current) {
      clearTimeout(advanceTimeoutRef.current);
      advanceTimeoutRef.current = null;
    }

    setCurrentProblemIndex(0);
    setPlacedChoiceId(null);
    setTrialResults([]);
    setIsInteractionLocked(false);
    questionStartedAtRef.current = Date.now();
    setPhase('play');
  }, []);

  const sessionResult = useMemo(
    () => ({
      session_id: 'mock-session-raven',
      trialResults,
    }),
    [trialResults],
  );

  useEffect(() => {
    if (trialResults.length === MOCK_PROBLEMS.length) {
      console.log('raven mock session result', sessionResult);
    }
  }, [sessionResult, trialResults.length]);

  if (!activeGame || !currentProblem) {
    return null;
  }

  return (
    <View style={styles.screen}>
      <View style={styles.stage}>
        <RavenNavigation areaLabel={area.label} activeGameId={activeGame.id} />
        <RavenTimerHeader timeProgress={timeProgress} />

        <View style={styles.playArea}>
          {phase === 'intro' ? (
            <RavenIntroSection
              boardImage={BOARD_IMAGE}
              onStart={startGame}
              optionImages={[OPTION_1_IMAGE, OPTION_2_IMAGE]}
            />
          ) : (
            <View style={styles.content}>
              <RavenBoardSection boardImage={currentProblem.boardImage} />
              <RavenOptionSection
                isInteractionLocked={isInteractionLocked}
                onOptionSelect={handleOptionSelect}
                options={currentProblem.options}
                placedChoiceId={placedChoiceId}
              />
            </View>
          )}

          <View style={styles.remainingBox}>
            <Text style={styles.remainingLabel}>남은 문제</Text>
            <Text style={styles.remainingCount}>{remainingQuestionCount}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

type RavenNavigationProps = {
  areaLabel: string;
  activeGameId: string;
};

function RavenNavigation({ areaLabel, activeGameId }: RavenNavigationProps) {
  const area = getTrainingArea('problem-solving');

  return (
    <View style={styles.navRow}>
      <Pressable
        accessibilityLabel="go back to main page"
        accessibilityRole="button"
        onPress={() => router.replace('/')}
        style={({ pressed }) => [styles.backButton, pressed && styles.buttonPressed]}
      >
        <Text style={styles.backButtonText}>메인으로</Text>
      </Pressable>

      <View style={styles.gameButtons}>
        {area.games.map((game) => (
          <Pressable
            accessibilityLabel={`${areaLabel} ${game.order}번 게임`}
            accessibilityRole="button"
            key={game.id}
            onPress={() => router.replace(game.route)}
            style={({ pressed }) => [
              styles.gameButton,
              game.id === activeGameId && styles.activeGameButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text
              style={[
                styles.gameButtonText,
                game.id === activeGameId && styles.activeGameButtonText,
              ]}
            >
              {game.order}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

type RavenTimerHeaderProps = {
  timeProgress: number;
};

function RavenTimerHeader({ timeProgress }: RavenTimerHeaderProps) {
  const remainingSeconds = Math.round(TOTAL_TIME_SECONDS * timeProgress);

  return (
    <View style={styles.header}>
      <View style={styles.timeBar}>
        <View style={[styles.timeBarFill, { width: `${timeProgress * 100}%` }]} />
      </View>
      <View style={styles.timeBox}>
        <Text style={styles.timeText}>{remainingSeconds}</Text>
      </View>
    </View>
  );
}

type RavenIntroSectionProps = {
  boardImage: number;
  onStart: () => void;
  optionImages: readonly number[];
};

function RavenIntroSection({ boardImage, onStart, optionImages }: RavenIntroSectionProps) {
  return (
    <View style={styles.introContainer}>
      <Text style={styles.introAreaText}>문제해결</Text>
      <Text style={styles.introTitle}>RAVEN MATRICES</Text>
      <Text style={styles.introDescription}>
        문제판을 보고 빈칸에 들어갈 도형을 골라요. 선택지를 누르면 다음 문제로 넘어가요.
      </Text>

      <View style={styles.introPreviewRow}>
        <View style={styles.introPreviewBoard}>
          <Image contentFit="contain" source={boardImage} style={styles.introBoardImage} />
        </View>

        <View style={styles.introPreviewOptions}>
          {optionImages.map((imageSource, index) => (
            <View key={`${index}-${imageSource}`} style={styles.introPreviewOptionCard}>
              <Image contentFit="contain" source={imageSource} style={styles.introPreviewOptionImage} />
            </View>
          ))}
        </View>
      </View>

      <Pressable onPress={onStart} style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}>
        <Text style={styles.startButtonText}>시작하기</Text>
      </Pressable>
    </View>
  );
}

type RavenBoardSectionProps = {
  boardImage: number;
};

function RavenBoardSection({ boardImage }: RavenBoardSectionProps) {
  const questionLabel = '';

  return (
    <View style={styles.leftPanel}>
      <View style={styles.titleBlock}>
        <Text style={styles.title}>빈칸에 들어갈 도형을 골라보세요</Text>
        <Text style={styles.progressText}>{questionLabel}번 문제</Text>
      </View>

      <View style={styles.boardCard}>
        <View style={styles.boardImageFrame}>
          <Image contentFit="contain" source={boardImage} style={styles.boardImage} />

        </View>
      </View>
    </View>
  );
}

type RavenOptionSectionProps = {
  isInteractionLocked: boolean;
  onOptionSelect: (option: MockOption) => void;
  options: readonly MockOption[];
  placedChoiceId: number | null;
};

function RavenOptionSection({
  isInteractionLocked,
  onOptionSelect,
  options,
  placedChoiceId,
}: RavenOptionSectionProps) {
  return (
    <View style={styles.rightPanel}>
      <View style={styles.optionGrid}>
        {options.map((option) => (
          <RavenOptionCard
            isDisabled={isInteractionLocked}
            isPlaced={option.choiceId === placedChoiceId}
            key={option.choiceId}
            onPress={() => onOptionSelect(option)}
            option={option}
          />
        ))}
      </View>
    </View>
  );
}

type RavenOptionCardProps = {
  isDisabled: boolean;
  isPlaced: boolean;
  onPress: () => void;
  option: MockOption;
};

function RavenOptionCard({ isDisabled, isPlaced, onPress, option }: RavenOptionCardProps) {
  return (
    <Pressable
      accessibilityLabel={`${option.optionIndex}번 선택지`}
      accessibilityRole="button"
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.optionCard,
        isPlaced && styles.optionCardPlaced,
        isDisabled && !isPlaced && styles.optionCardLocked,
        pressed && styles.optionCardPressed,
      ]}
    >
      <View style={[styles.optionBadge, isPlaced && styles.optionBadgePlaced]}>
        <Text style={[styles.optionBadgeText, isPlaced && styles.optionBadgeTextPlaced]}>
          {option.optionIndex}
        </Text>
      </View>
      <Image
        contentFit="contain"
        source={option.image}
        style={[
          styles.optionImage,
          isPlaced && styles.optionImagePlaced,
          {
            transform: [{ scale: option.optionDisplay.optionScale }],
          },
        ]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    flex: 1,
    justifyContent: 'center',
  },
  stage: {
    aspectRatio: 16 / 10,
    backgroundColor: '#fbfaf5',
    borderColor: '#242424',
    borderRadius: 24,
    borderWidth: 2,
    maxHeight: '92%',
    maxWidth: '94%',
    paddingBottom: '3%',
    paddingHorizontal: '5.5%',
    paddingTop: '4%',
    width: '100%',
  },
  navRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
  },
  backButton: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 8,
    borderWidth: 2,
    justifyContent: 'center',
    minWidth: 92,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  buttonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
  backButtonText: {
    color: '#242424',
    fontSize: 14,
    fontWeight: '700',
  },
  gameButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  gameButton: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 8,
    borderWidth: 2,
    height: 34,
    justifyContent: 'center',
    width: 38,
  },
  activeGameButton: {
    backgroundColor: '#242424',
  },
  gameButtonText: {
    color: '#242424',
    fontSize: 15,
    fontWeight: '800',
  },
  activeGameButtonText: {
    color: '#ffffff',
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 24,
    height: '10%',
  },
  timeBar: {
    borderColor: '#242424',
    borderRadius: 6,
    borderWidth: 2,
    flex: 1,
    height: '68%',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  timeBarFill: {
    backgroundColor: '#8ccf5f',
    height: '100%',
  },
  timeBox: {
    alignItems: 'center',
    borderColor: '#242424',
    borderRadius: 7,
    borderWidth: 2,
    height: '78%',
    justifyContent: 'center',
    width: 58,
  },
  timeText: {
    color: '#242424',
    fontSize: 16,
    fontWeight: '700',
  },
  playArea: {
    borderColor: '#242424',
    borderRadius: 18,
    borderStyle: 'dashed',
    borderWidth: 2,
    flex: 1,
    marginTop: '3%',
    overflow: 'hidden',
    position: 'relative',
  },
  content: {
    alignItems: 'flex-start',
    columnGap: 18,
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 20,
    paddingHorizontal: 32,
    paddingTop: 16,
  },
  introContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 48,
    paddingVertical: 28,
  },
  introAreaText: {
    color: '#8a7f53',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 10,
  },
  introTitle: {
    color: '#1d1d1b',
    fontSize: 34,
    fontWeight: '900',
    marginBottom: 14,
    textAlign: 'center',
  },
  introDescription: {
    color: '#4d4d4d',
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 28,
    marginBottom: 26,
    maxWidth: 700,
    textAlign: 'center',
  },
  introPreviewRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 28,
    marginBottom: 30,
  },
  introPreviewBoard: {
    backgroundColor: '#fffef8',
    borderColor: '#2b2b29',
    borderRadius: 22,
    borderWidth: 2,
    height: 220,
    overflow: 'hidden',
    padding: 12,
    width: 220,
  },
  introBoardImage: {
    height: '100%',
    width: '100%',
  },
  introPreviewOptions: {
    flexDirection: 'row',
    gap: 18,
  },
  introPreviewOptionCard: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#2f2c24',
    borderRadius: 20,
    borderWidth: 2,
    height: 128,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 128,
  },
  introPreviewOptionImage: {
    height: '80%',
    width: '80%',
  },
  startButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 16,
    minWidth: 200,
    paddingHorizontal: 28,
    paddingVertical: 16,
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  leftPanel: {
    gap: 16,
    width: BOARD_FRAME_SIZE,
  },
  titleBlock: {
    gap: 4,
    paddingLeft: 40,
  },
  title: {
    color: '#1d1d1b',
    fontSize: 24,
    fontWeight: '800',
  },
  progressText: {
    color: '#7b7153',
    display: 'none',
    fontSize: 13,
    fontWeight: '700',
  },
  boardCard: {
    alignSelf: 'flex-start',
    backgroundColor: '#fffef8',
    borderColor: '#2b2b29',
    borderRadius: 26,
    borderWidth: 2,
    height: BOARD_FRAME_SIZE,
    justifyContent: 'center',
    marginLeft: 40,
    overflow: 'hidden',
    padding: 18,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    width: BOARD_FRAME_SIZE,
  },
  boardImageFrame: {
    flex: 1,
    position: 'relative',
  },
  boardImage: {
    height: '100%',
    width: '100%',
  },
  rightPanel: {
    alignSelf: 'flex-start',
    marginTop: 52,
    transform: [{ translateX: -30 }],
    width: OPTION_FRAME_WIDTH,
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TILE_GAP,
    width: OPTION_FRAME_WIDTH,
  },
  optionCard: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#2f2c24',
    borderRadius: 22,
    borderWidth: 2,
    height: OPTION_TILE_SIZE,
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
    width: OPTION_TILE_SIZE,
  },
  optionCardPlaced: {
    backgroundColor: '#2f2c24',
    borderColor: '#f4de7f',
    borderWidth: 5,
    shadowColor: '#2f2c24',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    transform: [{ scale: 1.03 }],
  },
  optionCardLocked: {
    opacity: 0.35,
  },
  optionCardPressed: {
    transform: [{ scale: 0.98 }],
  },
  optionBadge: {
    alignItems: 'center',
    backgroundColor: '#f2eddc',
    borderRadius: 999,
    height: 28,
    justifyContent: 'center',
    left: 12,
    position: 'absolute',
    top: 12,
    width: 28,
    zIndex: 1,
  },
  optionBadgePlaced: {
    backgroundColor: '#ffe98f',
  },
  optionBadgeText: {
    color: '#2f2c24',
    fontSize: 14,
    fontWeight: '800',
  },
  optionBadgeTextPlaced: {
    color: '#2f2c24',
  },
  optionImage: {
    height: '78%',
    position: 'absolute',
    width: '78%',
  },
  optionImagePlaced: {
    opacity: 0.98,
  },
  remainingBox: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 10,
    borderWidth: 2,
    justifyContent: 'center',
    paddingVertical: 8,
    position: 'absolute',
    right: '2.5%',
    top: '5%',
    width: 78,
  },
  remainingLabel: {
    color: '#242424',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  remainingCount: {
    color: '#242424',
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 22,
  },
});
