import { Image } from 'expo-image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';

import blueStarImage from '@/assets/images/star-position/blue-star.png';
import greenStarImage from '@/assets/images/star-position/green-star.png';
import purpleStarImage from '@/assets/images/star-position/purple-star.png';
import redStarImage from '@/assets/images/star-position/red-star.png';
import xImage from '@/assets/images/star-position/x.png';
import yellowStarImage from '@/assets/images/star-position/yellow-star.png';

type Level = 1 | 2 | 3 | 4 | 5;
type Phase = 'memorize' | 'recall';
type CueType = 'target' | 'distractor';

type RoundCue = {
  id: string;
  slotIndex: number;
  type: CueType;
};

type StarImageSource = (typeof STAR_IMAGES)[number];

type RoundState = {
  cues: RoundCue[];
  id: string;
  starImage: StarImageSource;
  targetSlotIndices: number[];
};

type GameSize = {
  height: number;
  width: number;
};

const LEVEL_CONFIGS: Record<
  Level,
  {
    distractorCount: number;
    flashMs: number;
    roundCount: number;
    slotCount: number;
  }
> = {
  1: { distractorCount: 0, flashMs: 2000, roundCount: 12, slotCount: 3 },
  2: { distractorCount: 1, flashMs: 2000, roundCount: 9, slotCount: 3 },
  3: { distractorCount: 0, flashMs: 1800, roundCount: 8, slotCount: 4 },
  4: { distractorCount: 1, flashMs: 1500, roundCount: 7, slotCount: 4 },
  5: { distractorCount: 1, flashMs: 1200, roundCount: 6, slotCount: 5 },
};

const STAR_IMAGES = [
  redStarImage,
  yellowStarImage,
  greenStarImage,
  blueStarImage,
  purpleStarImage,
] as const;

const DECORATIVE_SPARKLES = [
  { left: '9%', size: 5, top: '18%' },
  { left: '22%', size: 4, top: '29%' },
  { left: '36%', size: 6, top: '16%' },
  { left: '58%', size: 5, top: '22%' },
  { left: '73%', size: 4, top: '31%' },
  { left: '87%', size: 6, top: '19%' },
  { left: '14%', size: 4, top: '70%' },
  { left: '29%', size: 5, top: '79%' },
  { left: '52%', size: 4, top: '73%' },
  { left: '69%', size: 5, top: '81%' },
  { left: '84%', size: 4, top: '68%' },
] as const;

const SESSION_TOTAL_MS = 180_000;
const CUE_GAP_MS = 260;
const RESULT_DELAY_MS = 900;
const RESPONSIVE_BASE_WIDTH = 760;
const RESPONSIVE_BASE_HEIGHT = 430;
const MIN_UI_SCALE = 0.54;
const MAX_UI_SCALE = 1.18;

export function StarPositionMemoryGame() {
  const level: Level = 1;
  const [sessionRemainingMs, setSessionRemainingMs] = useState(SESSION_TOTAL_MS);
  const [roundNumber, setRoundNumber] = useState(1);
  const [phase, setPhase] = useState<Phase>('memorize');
  const [round, setRound] = useState<RoundState>(() => createRound(1, createSeed()));
  const [memorizeStep, setMemorizeStep] = useState(0);
  const [selectedSlotIndices, setSelectedSlotIndices] = useState<number[]>([]);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [roundOutcome, setRoundOutcome] = useState<'failed' | 'success' | null>(null);
  const [highlightedSlotIndex, setHighlightedSlotIndex] = useState<number | null>(null);
  const [gameSize, setGameSize] = useState<GameSize>({ height: 0, width: 0 });

  const highlightTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextRoundTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const roundSettledRef = useRef(false);
  const roundStartedAtRef = useRef(0);
  const selectedSlotIndicesRef = useRef<number[]>([]);
  const mistakeCountRef = useRef(0);
  const sessionRemainingRef = useRef(SESSION_TOTAL_MS);

  const levelConfig = LEVEL_CONFIGS[level];
  const responsiveStyles = useMemo(() => createResponsiveStyles(gameSize), [gameSize]);
  const slotIndices = useMemo(
    () => Array.from({ length: levelConfig.slotCount }, (_, index) => index),
    [levelConfig.slotCount],
  );
  const sessionEnded = sessionRemainingMs <= 0;
  const guideText =
    phase === 'memorize' ? '별 위치를 기억해보아요' : '이제 별이 반짝인 순서대로 별을 눌러보아요';
  const visibleCue = useMemo(() => {
    if (phase !== 'memorize' || sessionEnded || memorizeStep % 2 === 1) {
      return null;
    }

    return round.cues[Math.floor(memorizeStep / 2)] ?? null;
  }, [memorizeStep, phase, round.cues, sessionEnded]);

  useEffect(() => {
    selectedSlotIndicesRef.current = selectedSlotIndices;
  }, [selectedSlotIndices]);

  useEffect(() => {
    mistakeCountRef.current = mistakeCount;
  }, [mistakeCount]);

  useEffect(() => {
    sessionRemainingRef.current = sessionRemainingMs;
  }, [sessionRemainingMs]);

  useEffect(() => {
    roundStartedAtRef.current = Date.now();
  }, []);

  const clearTimers = useCallback(() => {
    if (nextRoundTimeoutRef.current) {
      clearTimeout(nextRoundTimeoutRef.current);
      nextRoundTimeoutRef.current = null;
    }

    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
      highlightTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const prepareRound = useCallback(
    (nextLevel: Level) => {
      clearTimers();

      const nextRound = createRound(nextLevel, createSeed());

      roundSettledRef.current = false;
      roundStartedAtRef.current = Date.now();
      setRound(nextRound);
      setPhase('memorize');
      setMemorizeStep(0);
      setSelectedSlotIndices([]);
      setMistakeCount(0);
      setRoundOutcome(null);
      setHighlightedSlotIndex(null);
    },
    [clearTimers],
  );

  const resetSession = useCallback(
    (nextLevel: Level) => {
      setSessionRemainingMs(SESSION_TOTAL_MS);
      setRoundNumber(1);
      prepareRound(nextLevel);
    },
    [prepareRound],
  );

  const completeRound = useCallback(
    (outcome: 'failed' | 'success') => {
      if (roundSettledRef.current) {
        return;
      }

      roundSettledRef.current = true;
      setRoundOutcome(outcome);

      const elapsedMs = Date.now() - roundStartedAtRef.current;
      const nextRoundDelayMs = Math.max(getRoundTotalMs(level) - elapsedMs, RESULT_DELAY_MS);

      nextRoundTimeoutRef.current = setTimeout(() => {
        if (roundNumber >= LEVEL_CONFIGS[level].roundCount) {
          setSessionRemainingMs(0);
          return;
        }

        if (sessionRemainingRef.current <= 0) {
          return;
        }

        setRoundNumber((current) => current + 1);
        prepareRound(level);
      }, nextRoundDelayMs);
    },
    [level, prepareRound, roundNumber],
  );

  const handleRestart = () => {
    resetSession(level);
  };

  const handleSlotPress = (slotIndex: number) => {
    if (phase !== 'recall' || roundOutcome || sessionEnded) {
      return;
    }

    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
    }

    setHighlightedSlotIndex(slotIndex);
    highlightTimeoutRef.current = setTimeout(() => {
      setHighlightedSlotIndex(null);
    }, 1000);

    const nextIndex = selectedSlotIndicesRef.current.length;
    const expectedSlotIndex = round.targetSlotIndices[nextIndex];
    const nextSelections = [...selectedSlotIndicesRef.current, slotIndex];

    selectedSlotIndicesRef.current = nextSelections;

    if (slotIndex === expectedSlotIndex) {
      setSelectedSlotIndices(nextSelections);

      if (nextSelections.length === round.targetSlotIndices.length) {
        completeRound(mistakeCountRef.current === 0 ? 'success' : 'failed');
      }

      return;
    }

    setMistakeCount((current) => current + 1);
  };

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

  useEffect(() => {
    if (sessionEnded) {
      clearTimers();
      return;
    }

    const interval = setInterval(() => {
      setSessionRemainingMs((current) => Math.max(current - 1000, 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [clearTimers, sessionEnded]);

  useEffect(() => {
    if (phase !== 'memorize' || sessionEnded) {
      return;
    }

    const totalCueSteps = round.cues.length * 2;

    if (memorizeStep >= totalCueSteps) {
      const transitionTimeout = setTimeout(() => {
        setPhase('recall');
      }, CUE_GAP_MS);

      return () => clearTimeout(transitionTimeout);
    }

    const stepDuration = memorizeStep % 2 === 0 ? levelConfig.flashMs : CUE_GAP_MS;
    const stepTimeout = setTimeout(() => {
      setMemorizeStep((current) => current + 1);
    }, stepDuration);

    return () => clearTimeout(stepTimeout);
  }, [levelConfig.flashMs, memorizeStep, phase, round.cues.length, sessionEnded]);

  useEffect(() => {
    if (phase !== 'recall' || roundOutcome || sessionEnded) {
      return;
    }

    const recallMs = getRecallMs(level, round.cues.length);
    const recallTimeout = setTimeout(() => {
      completeRound('failed');
    }, recallMs);

    return () => clearTimeout(recallTimeout);
  }, [completeRound, level, phase, round.cues.length, round.id, roundOutcome, sessionEnded]);

  return (
    <View
      onLayout={handleGameLayout}
      style={[styles.gameShell, responsiveStyles.gameShell]}
    >
      <View style={[styles.boardFrame, responsiveStyles.boardFrame]}>
        <View style={[styles.boardGlow, responsiveStyles.boardGlow]} />

        {DECORATIVE_SPARKLES.map((sparkle, index) => (
          <View
            key={`${sparkle.left}-${sparkle.top}-${index}`}
            style={[
              styles.sparkle,
              {
                height: sparkle.size,
                left: sparkle.left,
                top: sparkle.top,
                width: sparkle.size,
              },
            ]}
          />
        ))}

        {!sessionEnded ? (
          <Text style={[styles.guideText, responsiveStyles.guideText]}>{guideText}</Text>
        ) : null}

        <View
          style={[
            styles.slotRow,
            responsiveStyles.slotRow,
            slotIndices.length >= 5 && styles.slotRowWide,
          ]}
        >
          {slotIndices.map((slotIndex) => {
            const isSelected = highlightedSlotIndex === slotIndex;
            const isVisibleCue = visibleCue?.slotIndex === slotIndex;
            const isDistractorCue = visibleCue?.type === 'distractor' && isVisibleCue;

            return (
              <Pressable
                accessibilityLabel={`star slot ${slotIndex + 1}`}
                accessibilityRole="button"
                disabled={phase !== 'recall' || !!roundOutcome || sessionEnded}
                key={slotIndex}
                onPress={() => handleSlotPress(slotIndex)}
                style={({ pressed }) => [
                  styles.slotButton,
                  responsiveStyles.slotButton,
                  pressed &&
                    phase === 'recall' &&
                    !roundOutcome &&
                    !sessionEnded &&
                    styles.buttonPressed,
                ]}
              >
                <View
                  style={[
                    styles.slotDiamond,
                    responsiveStyles.slotDiamond,
                    phase === 'recall' && styles.slotDiamondRecall,
                    isVisibleCue && isDistractorCue && styles.slotDiamondDistractor,
                  ]}
                >
                  <View style={styles.slotDiamondInner}>
                    <View
                      style={[
                        styles.slotImageAligner,
                        ((isVisibleCue && !isDistractorCue) || isSelected) && styles.slotImageGlow,
                        ((isVisibleCue && !isDistractorCue) || isSelected) &&
                          responsiveStyles.slotImageGlow,
                      ]}
                    >
                      <Image
                        contentFit="contain"
                        source={isDistractorCue ? xImage : round.starImage}
                        style={[
                          styles.slotImage,
                          responsiveStyles.slotImage,
                          isVisibleCue && !isDistractorCue && styles.slotImageActive,
                          isDistractorCue && styles.slotImageDistractor,
                          isSelected && styles.slotImageSelected,
                        ]}
                      />
                    </View>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>

        {sessionEnded ? (
          <View style={[styles.finishedCard, responsiveStyles.finishedCard]}>
            <Text style={[styles.finishedTitle, responsiveStyles.finishedTitle]}>세션 종료</Text>

            <Pressable
              accessibilityLabel="restart memory session"
              accessibilityRole="button"
              onPress={handleRestart}
              style={({ pressed }) => [
                styles.restartButton,
                responsiveStyles.restartButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={[styles.restartButtonText, responsiveStyles.restartButtonText]}>
                다시 시작
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function createRound(level: Level, seed: number): RoundState {
  const { distractorCount, slotCount } = LEVEL_CONFIGS[level];
  const baseSlotIndices = Array.from({ length: slotCount }, (_, index) => index);
  const targetSlotIndices = shuffle(baseSlotIndices, seed);
  const starImage = STAR_IMAGES[seed % STAR_IMAGES.length];

  const cues: RoundCue[] = targetSlotIndices.map((slotIndex, index) => ({
    id: `target-${seed}-${index}`,
    slotIndex,
    type: 'target',
  }));

  const distractorSlots = shuffle(baseSlotIndices, seed + 41).slice(0, distractorCount);

  distractorSlots.forEach((slotIndex, index) => {
    const insertIndex = Math.min(
      cues.length,
      1 + ((seed + index * 17) % Math.max(cues.length - 1, 1)),
    );

    cues.splice(insertIndex, 0, {
      id: `distractor-${seed}-${index}`,
      slotIndex,
      type: 'distractor',
    });
  });

  return {
    cues,
    id: `round-${seed}`,
    starImage,
    targetSlotIndices,
  };
}

function getRoundTotalMs(level: Level) {
  return SESSION_TOTAL_MS / LEVEL_CONFIGS[level].roundCount;
}

function getMemorizeMs(level: Level, cueCount: number) {
  return cueCount * (LEVEL_CONFIGS[level].flashMs + CUE_GAP_MS) + CUE_GAP_MS;
}

function getRecallMs(level: Level, cueCount: number) {
  return Math.max(getRoundTotalMs(level) - getMemorizeMs(level, cueCount) - RESULT_DELAY_MS, 1000);
}

function shuffle<T>(items: readonly T[], seed: number): T[] {
  const result = [...items];
  let currentSeed = seed;

  for (let index = result.length - 1; index > 0; index -= 1) {
    currentSeed = (currentSeed * 9301 + 49297) % 233280;
    const randomIndex = Math.floor((currentSeed / 233280) * (index + 1));
    const temp = result[index];
    result[index] = result[randomIndex];
    result[randomIndex] = temp;
  }

  return result;
}

function createSeed() {
  return Date.now() + Math.floor(Math.random() * 1000);
}

function createResponsiveStyles(size: GameSize) {
  const availableWidth = Math.max(size.width - 16, 1);
  const availableHeight = Math.max(size.height - 16, 1);
  const rawScale =
    size.width > 0 && size.height > 0
      ? Math.min(availableWidth / RESPONSIVE_BASE_WIDTH, availableHeight / RESPONSIVE_BASE_HEIGHT)
      : 1;
  const scale = clamp(rawScale, MIN_UI_SCALE, MAX_UI_SCALE);

  return {
    boardFrame: {
      borderRadius: scaleValue(28, scale),
      marginTop: 0,
    },
    boardGlow: {
      borderRadius: scaleValue(220, scale),
      height: scaleValue(320, scale),
      width: scaleValue(320, scale),
    },
    finishedCard: {
      borderRadius: scaleValue(24, scale),
      paddingHorizontal: scaleValue(28, scale),
      paddingVertical: scaleValue(24, scale),
    },
    finishedTitle: {
      fontSize: scaleValue(24, scale),
      marginBottom: scaleValue(16, scale),
    },
    gameShell: {
      padding: scaleValue(10, scale),
    },
    guideText: {
      fontSize: scaleValue(20, scale),
      marginTop: scaleValue(44, scale),
    },
    restartButton: {
      borderRadius: scaleValue(14, scale),
      marginTop: scaleValue(4, scale),
      minWidth: scaleValue(128, scale),
      paddingHorizontal: scaleValue(16, scale),
      paddingVertical: scaleValue(10, scale),
    },
    restartButtonText: {
      fontSize: scaleValue(15, scale),
    },
    slotButton: {
      height: scaleValue(154, scale),
      width: scaleValue(132, scale),
    },
    slotDiamond: {
      height: scaleValue(150, scale),
      width: scaleValue(150, scale),
    },
    slotImage: {
      height: scaleValue(102, scale),
      width: scaleValue(102, scale),
    },
    slotImageGlow: {
      shadowRadius: scaleValue(28, scale),
    },
    slotRow: {
      marginTop: scaleValue(42, scale),
    },
  };
}

function scaleValue(value: number, scale: number) {
  return Math.round(value * scale);
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

const styles = StyleSheet.create({
  boardFrame: {
    backgroundColor: 'transparent',
    borderRadius: 28,
    borderWidth: 0,
    flex: 1,
    marginTop: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  boardGlow: {
    backgroundColor: '#d7ecff',
    borderRadius: 220,
    height: 320,
    opacity: 0.48,
    position: 'absolute',
    right: '-10%',
    top: '-16%',
    width: 320,
  },
  buttonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  finishedCard: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderColor: '#8aa7c4',
    borderRadius: 24,
    borderWidth: 2,
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 24,
    position: 'absolute',
    top: '28%',
    zIndex: 15,
  },
  finishedTitle: {
    color: '#203448',
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 16,
  },
  gameShell: {
    flex: 1,
    overflow: 'hidden',
    padding: 10,
  },
  guideText: {
    alignSelf: 'center',
    color: '#335b7d',
    fontSize: 20,
    fontWeight: '900',
    marginTop: 44,
    textAlign: 'center',
    zIndex: 5,
  },
  restartButton: {
    alignItems: 'center',
    backgroundColor: '#6e98b8',
    borderRadius: 14,
    justifyContent: 'center',
    marginTop: 4,
    minWidth: 128,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  restartButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  slotButton: {
    alignItems: 'center',
    height: 154,
    justifyContent: 'center',
    width: 132,
  },
  slotDiamond: {
    alignItems: 'center',
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderRadius: 999,
    borderWidth: 0,
    height: 150,
    justifyContent: 'center',
    transform: [{ rotate: '45deg' }],
    width: 150,
  },
  slotDiamondDistractor: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  slotDiamondInner: {
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-45deg' }],
  },
  slotDiamondRecall: {
    backgroundColor: 'transparent',
  },
  slotImage: {
    height: 102,
    opacity: 0.18,
    width: 102,
  },
  slotImageAligner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotImageGlow: {
    shadowColor: '#f6c94f',
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.92,
    shadowRadius: 28,
  },
  slotImageActive: {
    opacity: 1,
    transform: [{ scale: 1.34 }],
  },
  slotImageDistractor: {
    opacity: 0.94,
    transform: [{ scale: 1.12 }],
  },
  slotImageSelected: {
    opacity: 1,
    transform: [{ scale: 1.2 }],
  },
  slotRow: {
    alignItems: 'center',
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    marginTop: 42,
    width: '96%',
  },
  slotRowWide: {
    width: '100%',
  },
  sparkle: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 999,
    position: 'absolute',
  },
});
