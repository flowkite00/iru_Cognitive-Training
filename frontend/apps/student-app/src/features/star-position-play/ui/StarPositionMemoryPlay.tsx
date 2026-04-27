import { Image } from 'expo-image';
import { useCallback, useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';

import xImage from '@/assets/images/star-position/x.png';

import type { UseStarPositionMemoryPlayResult } from '../model/useStarPositionMemoryPlay';

type GameSize = {
  height: number;
  width: number;
};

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

const RESPONSIVE_BASE_WIDTH = 760;
const RESPONSIVE_BASE_HEIGHT = 430;
const MIN_UI_SCALE = 0.54;
const MAX_UI_SCALE = 1.18;

const INTRO_TEXT = {
  area: '기억력',
  title: '별 위치 기억하기',
  description: '반짝이는 별의 위치와 순서를 기억했다가 같은 순서로 눌러요.',
  start: '시작하기',
} as const;

export function StarPositionMemoryPlay({
  guideText,
  handleRestart,
  handleSlotPress,
  highlightedSlotIndex,
  phase,
  round,
  roundOutcome,
  sessionEnded,
  slotIndices,
  startGame,
  visibleCue,
}: UseStarPositionMemoryPlayResult) {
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

  if (phase === 'intro') {
    return (
      <View
        onLayout={handleGameLayout}
        style={[styles.gameShell, responsiveStyles.gameShell]}
      >
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{INTRO_TEXT.area}</Text>
          <Text style={styles.title}>{INTRO_TEXT.title}</Text>
          <Text style={styles.description}>{INTRO_TEXT.description}</Text>

          <View style={styles.demoRow}>
            {[0, 1, 2].map((slotIndex) => (
              <View
                key={slotIndex}
                style={[styles.slotButton, responsiveStyles.slotButton]}
              >
                <View style={[styles.slotDiamond, responsiveStyles.slotDiamond]}>
                  <View style={styles.slotDiamondInner}>
                    <View
                      style={[
                        styles.slotImageAligner,
                        slotIndex === 1 && styles.slotImageGlow,
                        slotIndex === 1 && responsiveStyles.slotImageGlow,
                      ]}
                    >
                      <Image
                        contentFit="contain"
                        source={round.starImage}
                        style={[
                          styles.slotImage,
                          responsiveStyles.slotImage,
                          slotIndex === 1 && styles.slotImageActive,
                        ]}
                      />
                    </View>
                  </View>
                </View>
              </View>
            ))}
          </View>

          <Pressable
            accessibilityLabel="start star position memory session"
            accessibilityRole="button"
            onPress={startGame}
            style={({ pressed }) => [
              styles.startButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.startButtonText}>{INTRO_TEXT.start}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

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
    introArea: {
      fontSize: scaleValue(18, scale),
    },
    introCard: {
      borderRadius: scaleValue(24, scale),
      paddingHorizontal: scaleValue(30, scale),
      paddingVertical: scaleValue(26, scale),
    },
    introDescription: {
      fontSize: scaleValue(18, scale),
      lineHeight: scaleValue(27, scale),
      marginBottom: scaleValue(24, scale),
    },
    introTitle: {
      fontSize: scaleValue(32, scale),
      marginBottom: scaleValue(12, scale),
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
    startButton: {
      borderRadius: scaleValue(14, scale),
      minWidth: scaleValue(140, scale),
      paddingHorizontal: scaleValue(18, scale),
      paddingVertical: scaleValue(12, scale),
    },
    startButtonText: {
      fontSize: scaleValue(16, scale),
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
  areaText: {
    color: '#6b9d3e',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 8,
  },
  centerContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  demoRow: {
    flexDirection: 'row',
    gap: 24,
    marginBottom: 28,
  },
  description: {
    color: '#4d4d4d',
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 26,
    marginBottom: 24,
    maxWidth: 620,
    textAlign: 'center',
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
  introArea: {
    color: '#6e98b8',
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 8,
    textAlign: 'center',
  },
  introCard: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderColor: '#8aa7c4',
    borderRadius: 24,
    borderWidth: 2,
    justifyContent: 'center',
    maxWidth: 640,
    paddingHorizontal: 30,
    paddingVertical: 26,
    position: 'absolute',
    top: '24%',
    zIndex: 15,
  },
  introDescription: {
    color: '#4d5e70',
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 27,
    marginBottom: 24,
    textAlign: 'center',
  },
  introTitle: {
    color: '#203448',
    fontSize: 32,
    fontWeight: '900',
    marginBottom: 12,
    textAlign: 'center',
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
  startButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 14,
    justifyContent: 'center',
    minWidth: 180,
    paddingHorizontal: 28,
    paddingVertical: 15,
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  title: {
    color: '#242424',
    fontSize: 32,
    fontWeight: '900',
    marginBottom: 12,
    textAlign: 'center',
  },
  sparkle: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 999,
    position: 'absolute',
  },
});
