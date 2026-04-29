import { Image } from 'expo-image';
import { useCallback, useMemo, useRef, useState, type RefObject } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type PanResponderGestureState,
} from 'react-native';

import type { PuzzleMatchOption } from '../model/types';
import type { UsePuzzleMatchPlayResult } from '../model/usePuzzleMatchPlay';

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
  area: '\uBB38\uC81C \uD574\uACB0',
  description:
    '\uC67C\uCABD \uADF8\uB9BC\uC744 \uBCF4\uACE0 \uBE48 \uCE78\uC5D0 \uB9DE\uB294 \uC870\uAC01\uC744 \uACE8\uB77C\uC8FC\uC138\uC694.',
  instruction: '\uBE48 \uCE78\uC5D0 \uB9DE\uB294 \uC870\uAC01\uC744 \uACE8\uB77C\uC8FC\uC138\uC694.',
  start: '\uC2DC\uC791\uD558\uAE30',
  title: '\uD37C\uC990 \uB9DE\uCD94\uAE30',
} as const;

export function PuzzleMatchPlay({
  boardImage,
  currentProblem,
  handleOptionSelect,
  introOptionImages,
  isInteractionLocked,
  isPreparingAssets,
  phase,
  selectedChoiceId,
  startGame,
}: UsePuzzleMatchPlayResult) {
  const dropTargetRef = useRef<View>(null);
  const dropTargetRectRef = useRef<DropTargetRect | null>(null);
  const [isDropTargetActive, setIsDropTargetActive] = useState(false);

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
    (option: PuzzleMatchOption, gestureState: PanResponderGestureState) => {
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

  if (phase === 'intro') {
    return (
      <PuzzleMatchIntroSection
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
    <View style={styles.content}>
      <PuzzleMatchBoardSection
        boardImage={currentProblem.boardImage}
        dropTargetRef={dropTargetRef}
        isDropTargetActive={isDropTargetActive}
        onLayout={measureDropTarget}
      />
      <PuzzleMatchOptionSection
        isInteractionLocked={isInteractionLocked}
        onDragStateChange={handleDragStateChange}
        onOptionDrop={handleOptionDrop}
        options={currentProblem.options}
        selectedChoiceId={selectedChoiceId}
      />
    </View>
  );
}

type PuzzleMatchIntroSectionProps = {
  boardImage: ImageSourcePropType;
  isPreparingAssets: boolean;
  onStart: () => void;
  optionImages: readonly ImageSourcePropType[];
};

function PuzzleMatchIntroSection({
  boardImage,
  isPreparingAssets,
  onStart,
  optionImages,
}: PuzzleMatchIntroSectionProps) {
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
        accessibilityLabel="start puzzle match game"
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

type PuzzleMatchBoardSectionProps = {
  boardImage: ImageSourcePropType;
  dropTargetRef: RefObject<View | null>;
  isDropTargetActive: boolean;
  onLayout: () => void;
};

function PuzzleMatchBoardSection({
  boardImage,
  dropTargetRef,
  isDropTargetActive,
  onLayout,
}: PuzzleMatchBoardSectionProps) {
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

type PuzzleMatchOptionSectionProps = {
  isInteractionLocked: boolean;
  onDragStateChange: (isDragging: boolean, gestureState?: PanResponderGestureState) => void;
  onOptionDrop: (option: PuzzleMatchOption, gestureState: PanResponderGestureState) => boolean;
  options: readonly PuzzleMatchOption[];
  selectedChoiceId: number | null;
};

function PuzzleMatchOptionSection({
  isInteractionLocked,
  onDragStateChange,
  onOptionDrop,
  options,
  selectedChoiceId,
}: PuzzleMatchOptionSectionProps) {
  return (
    <View style={styles.rightPanel}>
      <View style={styles.optionGrid}>
        {options.map((option) => (
          <PuzzleMatchOptionCard
            isDisabled={isInteractionLocked}
            isSelected={option.choiceId === selectedChoiceId}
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

type PuzzleMatchOptionCardProps = {
  isDisabled: boolean;
  isSelected: boolean;
  onDragStateChange: (isDragging: boolean, gestureState?: PanResponderGestureState) => void;
  onDrop: (option: PuzzleMatchOption, gestureState: PanResponderGestureState) => boolean;
  option: PuzzleMatchOption;
};

function PuzzleMatchOptionCard({
  isDisabled,
  isSelected,
  onDragStateChange,
  onDrop,
  option,
}: PuzzleMatchOptionCardProps) {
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
          pan.setValue({ x: gestureState.dx, y: gestureState.dy });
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
    [isDisabled, onDragStateChange, onDrop, option, pan, resetPosition],
  );

  return (
    <Animated.View
      {...panResponder.panHandlers}
      accessibilityLabel={`option ${option.optionIndex}`}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, selected: isSelected }}
      style={[
        styles.optionCard,
        isSelected && styles.optionCardSelected,
        isDisabled && !isSelected && styles.optionCardLocked,
        isDragging && styles.optionCardDragging,
        {
          transform: [
            ...pan.getTranslateTransform(),
            { scale: isSelected ? 1.03 : isDragging ? 1.04 : 1 },
          ],
        },
      ]}
    >
      <View style={[styles.optionBadge, isSelected && styles.optionBadgeSelected]}>
        <Text style={[styles.optionBadgeText, isSelected && styles.optionBadgeTextSelected]}>
          {option.optionIndex}
        </Text>
      </View>
      <Image
        cachePolicy="memory-disk"
        contentFit="contain"
        source={option.image}
        style={[
          styles.optionImage,
          isSelected && styles.optionImageSelected,
          { transform: [{ scale: option.optionScale }] },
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
    padding: 0,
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
  optionBadgeSelected: {
    backgroundColor: '#ffe98f',
  },
  optionBadgeText: {
    color: '#2f2c24',
    fontSize: 14,
    fontWeight: '800',
  },
  optionBadgeTextSelected: {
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
  optionCardSelected: {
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
  optionImageSelected: {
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
