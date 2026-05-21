import { Image } from 'expo-image';
import { useCallback, useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, Text, View } from 'react-native';

import leftArrowImage from '@/assets/images/left_arrow.png';
import rightArrowImage from '@/assets/images/right_arrow.png';
import nightImage from '@/assets/images/star-position/night.png';
import xImage from '@/assets/images/star-position/x.png';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';

import { styles } from './StarPositionMemoryShared.styles';
import type { UseStarPositionMemoryPlayResult } from '../model/useStarPositionMemoryPlay';

type StarPositionMemoryPlayProps = UseStarPositionMemoryPlayResult & {
  introMode?: 'game' | 'practice';
  returnToGame?: () => void;
  startPractice?: () => void;
};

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
  area: '', // 고노고 스타일 인트로에서는 영역 라벨을 노출하지 않습니다.
  description: '', // 아래 슬롯 데모가 설명 역할을 하이로 상단 설명은 비워둥니다.
  title: '별 위치 기억하기',
  start: '시작하기',
} as const;

const PRACTICE_TEXT = {
  completeBody: '별 3개의 위치와 순서를 기억해서 눌러봤어요. 이제 실제 게임으로 돌아갈 수 있어요.',
  completeTitle: '연습 완료',
  description:
    '반짝이는 별 3개의 위치를 순서대로 기억해요. 별이 사라지면 처음 봤던 순서대로 눌러보세요.',
  goToGame: '게임으로 돌아가기',
  retry: '다시해보기',
  start: '연습 시작',
  title: '별 위치 기억하기 연습문제',
} as const;

export function StarPositionMemoryPlay({
  guideText,
  handleSlotPress,
  highlightedSlotIndex,
  correctionSlotIndex,
  phase,
  round,
  roundOutcome,
  sessionEnded,
  slotIndices,
  startGame,
  introMode = 'game',
  returnToGame,
  startPractice,
  visibleCue,
}: StarPositionMemoryPlayProps) {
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
        <HiddenMountedImages sources={[nightImage, xImage, round.starImage]} />
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{INTRO_TEXT.area}</Text>
          <Text style={styles.title}>
            {introMode === 'practice' ? PRACTICE_TEXT.title : INTRO_TEXT.title}
          </Text>
          <Text style={styles.description}>
            {introMode === 'practice' ? (
              PRACTICE_TEXT.description
            ) : (
              INTRO_TEXT.description
            )}
          </Text>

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
                        styles.slotImageGlow,
                        responsiveStyles.slotImageGlow,
                      ]}
                    >
                      <Image
                        contentFit="contain"
                        source={round.starImage}
                        style={[
                          styles.slotImage,
                          responsiveStyles.slotImage,
                          styles.slotImageActive,
                        ]}
                      />
                    </View>
                  </View>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.introButtonRow}>
            {introMode === 'practice' && returnToGame ? (
              <Pressable
                accessibilityRole="button"
                onPress={returnToGame}
                style={({ pressed }) => [styles.arrowButton, pressed && styles.buttonPressed]}
              >
                <Image
                  contentFit="contain"
                  pointerEvents="none"
                  source={leftArrowImage}
                  style={styles.arrowButtonImage}
                />
                <Text style={styles.arrowButtonLabel}>{PRACTICE_TEXT.goToGame}</Text>
              </Pressable>
            ) : null}
            {introMode === 'game' && startPractice ? (
              <Pressable
                accessibilityRole="button"
                onPress={startPractice}
                style={({ pressed }) => [styles.arrowButton, pressed && styles.buttonPressed]}
              >
                <Image
                  contentFit="contain"
                  pointerEvents="none"
                  source={leftArrowImage}
                  style={styles.arrowButtonImage}
                />
                <Text style={styles.arrowButtonLabel}>연습문제</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityLabel="start star position memory session"
              accessibilityRole="button"
              onPress={startGame}
              style={({ pressed }) => [styles.arrowButton, pressed && styles.buttonPressed]}
            >
              <Image
                contentFit="contain"
                pointerEvents="none"
                source={rightArrowImage}
                style={styles.arrowButtonImage}
              />
              <Text style={styles.arrowButtonLabel}>
                {introMode === 'practice' ? PRACTICE_TEXT.start : INTRO_TEXT.start}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View
      onLayout={handleGameLayout}
      style={[styles.gameShell, responsiveStyles.gameShell, styles.playGameShell]}
    >
      <View style={[styles.boardFrame, responsiveStyles.boardFrame]}>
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

        {sessionEnded && introMode === 'practice' ? (
          <View style={styles.centerContent}>
            <Text style={styles.areaText}>{INTRO_TEXT.area}</Text>
            <Text style={styles.title}>{PRACTICE_TEXT.completeTitle}</Text>
            <Text style={styles.description}>{PRACTICE_TEXT.completeBody}</Text>
            <View style={styles.actionRow}>
              <Pressable
                accessibilityRole="button"
                onPress={startGame}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.secondaryButtonText}>{PRACTICE_TEXT.retry}</Text>
              </Pressable>
              {returnToGame ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={returnToGame}
                  style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
                >
                  <Text style={styles.startButtonText}>{PRACTICE_TEXT.goToGame}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}

        {introMode === 'practice' && roundOutcome ? (
          <View
            style={[
              styles.feedbackPanel,
              roundOutcome === 'success' ? styles.correctPanel : styles.wrongPanel,
            ]}
          >
            <Text
              style={[
                styles.feedbackTitle,
                roundOutcome === 'success' ? styles.correctText : styles.wrongText,
              ]}
            >
              {roundOutcome === 'success' ? '정답!' : '괜찮아요'}
            </Text>
            <Text style={styles.feedbackMessage}>
              {roundOutcome === 'success'
                ? '별 3개의 위치와 순서를 잘 기억했어요.'
                : '빛나는 별이 이번에 눌러야 했던 정답이에요. 빛나는 별을 다시 눌러보아요.'}
            </Text>
          </View>
        ) : null}

        {introMode === 'practice' && !roundOutcome && correctionSlotIndex !== null ? (
          <View style={[styles.feedbackPanel, styles.wrongPanel]}>
            <Text style={styles.feedbackMessage}>빛나는 별이 이번에 눌러야 했던 정답이에요.</Text>
            <Text style={styles.feedbackMessage}>빛나는 별을 다시 눌러보아요.</Text>
          </View>
        ) : null}

        {!sessionEnded ? (
          <View
            style={[
              styles.slotRow,
              responsiveStyles.slotRow,
              slotIndices.length >= 5 && styles.slotRowWide,
            ]}
          >
            {slotIndices.map((slotIndex) => {
              const isSelected = highlightedSlotIndex === slotIndex;
              const isCorrectionSlot =
                introMode === 'practice' && !roundOutcome && correctionSlotIndex === slotIndex;
              const isVisibleCue = visibleCue?.slotIndex === slotIndex;
              const isDistractorCue = visibleCue?.type === 'distractor' && isVisibleCue;

              return (
                <Pressable
                  accessibilityLabel={`star slot ${slotIndex + 1}`}
                  accessibilityRole="button"
                  disabled={phase !== 'recall' || !!roundOutcome}
                  key={slotIndex}
                  onPress={() => handleSlotPress(slotIndex)}
                  style={({ pressed }) => [
                    styles.slotButton,
                    responsiveStyles.slotButton,
                    pressed && phase === 'recall' && !roundOutcome && styles.buttonPressed,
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
                          ((isVisibleCue && !isDistractorCue) || isSelected || isCorrectionSlot) &&
                            styles.slotImageGlow,
                          ((isVisibleCue && !isDistractorCue) || isSelected || isCorrectionSlot) &&
                            responsiveStyles.slotImageGlow,
                          isCorrectionSlot && styles.slotImageCorrectionGlow,
                        ]}
                      >
                        <Image
                          contentFit="contain"
                          source={round.starImage}
                          style={[
                            styles.slotImage,
                            responsiveStyles.slotImage,
                            isDistractorCue && styles.slotImageHidden,
                            isVisibleCue && !isDistractorCue && styles.slotImageActive,
                            isSelected && styles.slotImageSelected,
                            isCorrectionSlot && styles.slotImageCorrection,
                          ]}
                        />
                        <Image
                          contentFit="contain"
                          source={xImage}
                          style={[
                            styles.slotImage,
                            styles.slotImageOverlay,
                            responsiveStyles.slotImage,
                            isDistractorCue ? styles.slotImageDistractor : styles.slotImageHidden,
                          ]}
                        />
                      </View>
                    </View>
                  </View>
                </Pressable>
              );
            })}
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
      borderRadius: 0,
      marginTop: 0,
    },
    gameShell: {
      padding: scaleValue(10, scale),
    },
    guideText: {
      fontSize: scaleValue(24, scale),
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
      marginTop: scaleValue(78, scale),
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
