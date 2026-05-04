import { Image } from 'expo-image';
import { useCallback, useMemo, useRef, useState, type RefObject } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type PanResponderGestureState,
} from 'react-native';

import type { RavenMatricesOption } from '../model/types';
import type { UseRavenMatricesPlayResult } from '../model/useRavenMatricesPlay';

const TILE_SIZE = 116;
const TILE_GAP = 10;
const BOARD_FRAME_SIZE = TILE_SIZE * 3 + TILE_GAP * 2 + 36;
const OPTION_TILE_SIZE = Math.floor((BOARD_FRAME_SIZE - TILE_GAP) / 2);
const OPTION_FRAME_WIDTH = OPTION_TILE_SIZE * 2 + TILE_GAP;
const DROP_TARGET_HIT_SLOP = 24;

type DropTargetRect = {
  height: number;
  width: number;
  x: number;
  y: number;
};

const KOREAN_TEXT = {
  area: '문제 해결',
  description:
    '그림의 비어 있는 부분에 맞는 선택지를 빈 칸으로 끌어다 놓아요.',
  instruction: '빈 칸에 어울리는 그림을 끌어다 놓아요.',
  start: '시작하기',
  title: '레이븐 매트릭스 - 규칙을 찾아요',
} as const;

export function RavenMatricesPlay({
  boardImage,
  currentProblem,
  handleOptionSelect,
  introOptionImages,
  isInteractionLocked,
  isPreparingAssets,
  isSessionComplete,
  phase,
  placedChoiceId,
  startGame,
}: UseRavenMatricesPlayResult) {
  const dropTargetRef = useRef<View>(null);
  const contentRef = useRef<View>(null);
  const dropTargetRectRef = useRef<DropTargetRect | null>(null);
  const [isDropTargetActive, setIsDropTargetActive] = useState(false);
  const [dragScale, setDragScale] = useState(1);

  const handleContentLayout = useCallback((event: LayoutChangeEvent) => {
    const layoutWidth = event.nativeEvent.layout.width;

    requestAnimationFrame(() => {
      contentRef.current?.measureInWindow((_x, _y, measuredWidth) => {
        const nextDragScale = layoutWidth > 0 ? measuredWidth / layoutWidth : 1;
        setDragScale(currentScale =>
          Math.abs(currentScale - nextDragScale) > 0.001 ? nextDragScale : currentScale,
        );
      });
    });
  }, []);

  const measureDropTarget = useCallback(() => {
    requestAnimationFrame(() => {
      dropTargetRef.current?.measureInWindow((x, y, width, height) => {
        dropTargetRectRef.current = { height, width, x, y };
      });
    });
  }, []);

  const handleDragStateChange = useCallback(
    (isDragging: boolean, gestureState?: PanResponderGestureState) => {
      if (!isDragging || !gestureState) {
        setIsDropTargetActive(false);
        return;
      }

      setIsDropTargetActive(
        isPointInsideDropTarget(gestureState.moveX, gestureState.moveY, dropTargetRectRef.current),
      );
    },
    [],
  );

  const handleOptionDrop = useCallback(
    (option: RavenMatricesOption, gestureState: PanResponderGestureState) => {
      setIsDropTargetActive(false);

      if (isInteractionLocked) {
        return false;
      }

      const isInsideBoard = isPointInsideDropTarget(
        gestureState.moveX,
        gestureState.moveY,
        dropTargetRectRef.current,
      );

      if (!isInsideBoard) {
        return false;
      }

      handleOptionSelect(option);
      return true;
    },
    [handleOptionSelect, isInteractionLocked],
  );

  if (isSessionComplete) {
    return <View style={styles.content} />;
  }

  if (phase === 'intro') {
    return (
      <RavenMatricesIntroSection
        boardImage={boardImage}
        isPreparingAssets={isPreparingAssets}
        onStart={startGame}
        optionImages={introOptionImages}
      />
    );
  }

  if (!currentProblem) {
    return null;
  }

  return (
    <View
      collapsable={false}
      onLayout={handleContentLayout}
      ref={contentRef}
      style={styles.content}
    >
      <RavenMatricesBoardSection
        boardImage={currentProblem.boardImage}
        dropTargetRef={dropTargetRef}
        isDropTargetActive={isDropTargetActive}
        onLayout={measureDropTarget}
      />
      <RavenMatricesOptionSection
        dragScale={dragScale}
        isInteractionLocked={isInteractionLocked}
        onDragStateChange={handleDragStateChange}
        onOptionDrop={handleOptionDrop}
        options={currentProblem.options}
        placedChoiceId={placedChoiceId}
      />
    </View>
  );
}

type RavenMatricesIntroSectionProps = {
  boardImage: ImageSourcePropType;
  isPreparingAssets: boolean;
  onStart: () => void;
  optionImages: readonly ImageSourcePropType[];
};

function RavenMatricesIntroSection({
  boardImage,
  isPreparingAssets,
  onStart,
  optionImages,
}: RavenMatricesIntroSectionProps) {
  return (
    <View style={styles.introContainer}>
      <Text style={styles.introAreaText}>{KOREAN_TEXT.area}</Text>
      <Text style={styles.introTitle}>{KOREAN_TEXT.title}</Text>
      <Text style={styles.introDescription}>{KOREAN_TEXT.description}</Text>

      <View style={styles.introPreviewRow}>
        <View style={styles.introPreviewBoard}>
          <Image
            cachePolicy="memory-disk"
            contentFit="contain"
            source={boardImage}
            style={styles.introBoardImage}
          />
        </View>

        <View style={styles.introPreviewOptions}>
          {optionImages.map((imageSource, index) => (
            <View key={`${index}-${imageSource}`} style={styles.introPreviewOptionCard}>
              <Image
                cachePolicy="memory-disk"
                contentFit="contain"
                source={imageSource}
                style={styles.introPreviewOptionImage}
              />
            </View>
          ))}
        </View>
      </View>

      <Pressable
        accessibilityLabel="start raven matrices game"
        accessibilityRole="button"
        accessibilityState={{ disabled: isPreparingAssets }}
        disabled={isPreparingAssets}
        onPress={onStart}
        style={({ pressed }) => [
          styles.startButton,
          isPreparingAssets && styles.startButtonDisabled,
          pressed && !isPreparingAssets && styles.buttonPressed,
        ]}
      >
        <Text style={styles.startButtonText}>
          {isPreparingAssets ? '준비 중...' : KOREAN_TEXT.start}
        </Text>
      </Pressable>
    </View>
  );
}

type RavenMatricesBoardSectionProps = {
  boardImage: ImageSourcePropType;
  dropTargetRef: RefObject<View | null>;
  isDropTargetActive: boolean;
  onLayout: () => void;
};

function RavenMatricesBoardSection({
  boardImage,
  dropTargetRef,
  isDropTargetActive,
  onLayout,
}: RavenMatricesBoardSectionProps) {
  return (
    <View style={styles.leftPanel}>
      <View style={styles.titleBlock}>
        <Text style={styles.title}>{KOREAN_TEXT.instruction}</Text>
      </View>

      <View
        collapsable={false}
        onLayout={onLayout}
        ref={dropTargetRef}
        style={[styles.boardCard, isDropTargetActive && styles.boardCardDropActive]}
      >
        <View style={styles.boardImageFrame}>
          <Image
            cachePolicy="memory-disk"
            contentFit="contain"
            source={boardImage}
            style={styles.boardImage}
          />
        </View>
      </View>
    </View>
  );
}

type RavenMatricesOptionSectionProps = {
  dragScale: number;
  isInteractionLocked: boolean;
  onDragStateChange: (isDragging: boolean, gestureState?: PanResponderGestureState) => void;
  onOptionDrop: (option: RavenMatricesOption, gestureState: PanResponderGestureState) => boolean;
  options: readonly RavenMatricesOption[];
  placedChoiceId: number | null;
};

function RavenMatricesOptionSection({
  dragScale,
  isInteractionLocked,
  onDragStateChange,
  onOptionDrop,
  options,
  placedChoiceId,
}: RavenMatricesOptionSectionProps) {
  return (
    <View style={styles.rightPanel}>
      <View style={styles.optionGrid}>
        {options.map((option) => (
          <RavenMatricesOptionCard
            dragScale={dragScale}
            isDisabled={isInteractionLocked}
            isPlaced={option.choiceId === placedChoiceId}
            key={option.choiceId}
            onDragStateChange={onDragStateChange}
            onDrop={onOptionDrop}
            option={option}
          />
        ))}
      </View>
    </View>
  );
}

type RavenMatricesOptionCardProps = {
  dragScale: number;
  isDisabled: boolean;
  isPlaced: boolean;
  onDragStateChange: (isDragging: boolean, gestureState?: PanResponderGestureState) => void;
  onDrop: (option: RavenMatricesOption, gestureState: PanResponderGestureState) => boolean;
  option: RavenMatricesOption;
};

function RavenMatricesOptionCard({
  dragScale,
  isDisabled,
  isPlaced,
  onDragStateChange,
  onDrop,
  option,
}: RavenMatricesOptionCardProps) {
  const [pan] = useState(() => new Animated.ValueXY());
  const [isDragging, setIsDragging] = useState(false);

  const resetPosition = useCallback(() => {
    Animated.spring(pan, {
      friction: 18,
      tension: 180,
      toValue: { x: 0, y: 0 },
      useNativeDriver: true,
    }).start();
  }, [pan]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gestureState) =>
          !isDisabled && (Math.abs(gestureState.dx) > 4 || Math.abs(gestureState.dy) > 4),
        onPanResponderGrant: (_, gestureState) => {
          pan.stopAnimation();
          pan.setValue({ x: 0, y: 0 });
          setIsDragging(true);
          onDragStateChange(true, gestureState);
        },
        onPanResponderMove: (_, gestureState) => {
          const coordinateScale = dragScale > 0 ? dragScale : 1;
          pan.setValue({
            x: gestureState.dx / coordinateScale,
            y: gestureState.dy / coordinateScale,
          });
          onDragStateChange(true, gestureState);
        },
        onPanResponderRelease: (_, gestureState) => {
          setIsDragging(false);
          onDragStateChange(false);
          onDrop(option, gestureState);
          resetPosition();
        },
        onPanResponderTerminate: () => {
          setIsDragging(false);
          onDragStateChange(false);
          resetPosition();
        },
        onShouldBlockNativeResponder: () => true,
        onStartShouldSetPanResponder: () => !isDisabled,
      }),
    [dragScale, isDisabled, onDragStateChange, onDrop, option, pan, resetPosition],
  );

  return (
    <Animated.View
      {...panResponder.panHandlers}
      accessibilityLabel={`option ${option.optionIndex}`}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, selected: isPlaced }}
      style={[
        styles.optionCard,
        isPlaced && styles.optionCardPlaced,
        isDisabled && !isPlaced && styles.optionCardLocked,
        isDragging && styles.optionCardDragging,
        {
          transform: [
            ...pan.getTranslateTransform(),
            { scale: isPlaced ? 1.03 : isDragging ? 1.04 : 1 },
          ],
        },
      ]}
    >
      <View style={[styles.optionBadge, isPlaced && styles.optionBadgePlaced]}>
        <Text style={[styles.optionBadgeText, isPlaced && styles.optionBadgeTextPlaced]}>
          {option.optionIndex}
        </Text>
      </View>
      <Image
        cachePolicy="memory-disk"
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
    </Animated.View>
  );
}

function isPointInsideDropTarget(x: number, y: number, target: DropTargetRect | null) {
  if (!target) {
    return false;
  }

  return (
    x >= target.x - DROP_TARGET_HIT_SLOP &&
    x <= target.x + target.width + DROP_TARGET_HIT_SLOP &&
    y >= target.y - DROP_TARGET_HIT_SLOP &&
    y <= target.y + target.height + DROP_TARGET_HIT_SLOP
  );
}

const styles = StyleSheet.create({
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
  boardCardDropActive: {
    backgroundColor: '#fff8d7',
    borderColor: '#d9a548',
    shadowOpacity: 0.16,
  },
  boardImage: {
    height: '100%',
    width: '100%',
  },
  boardImageFrame: {
    flex: 1,
    position: 'relative',
  },
  buttonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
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
  introAreaText: {
    color: '#8a7f53',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 10,
  },
  introBoardImage: {
    height: '100%',
    width: '100%',
  },
  introContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 48,
    paddingVertical: 28,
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
    height: '100%',
    width: '100%',
  },
  introPreviewOptions: {
    flexDirection: 'row',
    gap: 18,
  },
  introPreviewRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 28,
    marginBottom: 30,
  },
  introTitle: {
    color: '#1d1d1b',
    fontSize: 34,
    fontWeight: '900',
    marginBottom: 14,
    textAlign: 'center',
  },
  leftPanel: {
    gap: 16,
    width: BOARD_FRAME_SIZE,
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
  optionCardLocked: {
    opacity: 0.35,
  },
  optionCardDragging: {
    elevation: 8,
    shadowColor: '#2f2c24',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    zIndex: 10,
  },
  optionCardPlaced: {
    backgroundColor: '#2f2c24',
    borderColor: '#f4de7f',
    borderWidth: 5,
    shadowColor: '#2f2c24',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TILE_GAP,
    width: OPTION_FRAME_WIDTH,
  },
  optionImage: {
    height: '100%',
    position: 'absolute',
    width: '100%',
  },
  optionImagePlaced: {
    opacity: 0.98,
  },
  rightPanel: {
    alignSelf: 'flex-start',
    marginTop: 52,
    transform: [{ translateX: -30 }],
    width: OPTION_FRAME_WIDTH,
  },
  startButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 16,
    minWidth: 200,
    paddingHorizontal: 28,
    paddingVertical: 16,
  },
  startButtonDisabled: {
    opacity: 0.58,
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  title: {
    color: '#1d1d1b',
    fontSize: 24,
    fontWeight: '800',
  },
  titleBlock: {
    gap: 4,
    paddingLeft: 40,
  },
});
