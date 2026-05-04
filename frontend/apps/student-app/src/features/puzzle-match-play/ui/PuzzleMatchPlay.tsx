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
  area: '문제 해결',
  description:
    '왼쪽 그림의 빈 칸을 보고, 맞는 조각을 빈 칸으로 드래그해요!',
  dragHint:
    '보기 조각을 손가락으로 길게 누른 뒤 빈 칸까지 옮겨요.',
  guidePiece: '맞는 조각',
  guideTarget: '빈 칸',
  instruction: '맞는 조각을 빈 칸으로 드래그해 주세요.',
  start: '시작하기',
  title: '퍼즐 맞추기',
} as const;

export function PuzzleMatchPlay({
  boardImage,
  currentProblem,
  handleOptionSelect,
  introOptionImages,
  isInteractionLocked,
  isPreparingAssets,
  isSessionComplete,
  phase,
  selectedChoiceId,
  startGame,
}: UsePuzzleMatchPlayResult) {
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

  if (isSessionComplete) {
    return <View style={styles.content} />;
  }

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
    <View
      collapsable={false}
      onLayout={handleContentLayout}
      ref={contentRef}
      style={styles.content}
    >
      <PuzzleMatchBoardSection
        boardImage={currentProblem.boardImage}
        dropTargetRef={dropTargetRef}
        isDropTargetActive={isDropTargetActive}
        onLayout={measureDropTarget}
      />
      <PuzzleMatchOptionSection
        dragScale={dragScale}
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

      <PuzzleMatchMiniGuide boardImage={boardImage} optionImage={optionImages[0] ?? boardImage} />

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

type PuzzleMatchMiniGuideProps = {
  boardImage: ImageSourcePropType;
  optionImage: ImageSourcePropType;
};

function PuzzleMatchMiniGuide({ boardImage, optionImage }: PuzzleMatchMiniGuideProps) {
  return (
    <View style={styles.guideWrap}>
      <View style={styles.guideStep}>
        <View style={styles.guideBoardThumb}>
          <Image
            cachePolicy="memory-disk"
            contentFit="contain"
            source={boardImage}
            style={styles.guideImage}
          />
          <View pointerEvents="none" style={styles.guideBlankSpot}>
            <Text style={styles.guideBlankText}>{KOREAN_TEXT.guideTarget}</Text>
          </View>
        </View>
      </View>

      <View style={styles.guideConnector}>
        <View style={styles.guideConnectorLine} />
        <Text style={styles.guideConnectorText}>{'>'}</Text>
      </View>

      <View style={styles.guideStep}>
        <View style={styles.guideDragStage}>
          <View style={styles.guidePieceThumb}>
            <Image
              cachePolicy="memory-disk"
              contentFit="contain"
              source={optionImage}
              style={styles.guideImage}
            />
          </View>
          <View pointerEvents="none" style={styles.guideFingerDot} />
          <View pointerEvents="none" style={styles.guideDragTrail} />
          <Text style={styles.guidePieceLabel}>{KOREAN_TEXT.guidePiece}</Text>
        </View>
      </View>

      <View style={styles.guideConnector}>
        <View style={styles.guideConnectorLine} />
        <Text style={styles.guideConnectorText}>{'>'}</Text>
      </View>

      <View style={styles.guideStep}>
        <View style={styles.guideDropStage}>
          <View style={styles.guideDropTarget}>
            <Text style={styles.guideDropText}>{KOREAN_TEXT.guideTarget}</Text>
          </View>
          <View style={styles.guidePieceThumbSmall}>
            <Image
              cachePolicy="memory-disk"
              contentFit="contain"
              source={optionImage}
              style={styles.guideImage}
            />
          </View>
        </View>
      </View>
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
  dragScale: number;
  isInteractionLocked: boolean;
  onDragStateChange: (isDragging: boolean, gestureState?: PanResponderGestureState) => void;
  onOptionDrop: (option: PuzzleMatchOption, gestureState: PanResponderGestureState) => boolean;
  options: readonly PuzzleMatchOption[];
  selectedChoiceId: number | null;
};

function PuzzleMatchOptionSection({
  dragScale,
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
            dragScale={dragScale}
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
  dragScale: number;
  isDisabled: boolean;
  isSelected: boolean;
  onDragStateChange: (isDragging: boolean, gestureState?: PanResponderGestureState) => void;
  onDrop: (option: PuzzleMatchOption, gestureState: PanResponderGestureState) => boolean;
  option: PuzzleMatchOption;
};

function PuzzleMatchOptionCard({
  dragScale,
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
  introContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 48,
    paddingVertical: 14,
  },
  introDescription: {
    color: '#4d4d4d',
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 28,
    marginBottom: 12,
    maxWidth: 700,
    textAlign: 'center',
  },
  introTitle: {
    color: '#1d1d1b',
    fontSize: 34,
    fontWeight: '900',
    marginBottom: 10,
    textAlign: 'center',
  },
  leftPanel: {
    gap: 16,
    width: BOARD_FRAME_SIZE,
  },
  guideBlankSpot: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 242, 189, 0.92)',
    borderColor: '#d8aa36',
    borderRadius: 8,
    borderStyle: 'dashed',
    borderWidth: 2,
    height: 40,
    justifyContent: 'center',
    left: '50%',
    marginLeft: -20,
    marginTop: -20,
    position: 'absolute',
    top: '50%',
    width: 40,
  },
  guideBlankText: {
    color: '#4d3d13',
    fontSize: 11,
    fontWeight: '900',
    lineHeight: 14,
    textAlign: 'center',
  },
  guideBoardThumb: {
    backgroundColor: '#fffef8',
    borderColor: '#242424',
    borderRadius: 18,
    borderWidth: 2,
    height: 140,
    overflow: 'hidden',
    padding: 12,
    width: 140,
  },
  guideConnector: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    width: 64,
  },
  guideConnectorLine: {
    backgroundColor: '#d6c589',
    height: 3,
    width: 34,
  },
  guideConnectorText: {
    color: '#7a6726',
    fontSize: 30,
    fontWeight: '900',
    lineHeight: 32,
    marginLeft: -1,
  },
  guideDragStage: {
    alignItems: 'center',
    height: 140,
    justifyContent: 'center',
    position: 'relative',
    width: 156,
  },
  guideDragTrail: {
    borderColor: '#d6a63d',
    borderRadius: 999,
    borderStyle: 'dashed',
    borderWidth: 2,
    height: 56,
    position: 'absolute',
    right: 20,
    top: 42,
    transform: [{ rotate: '-22deg' }],
    width: 92,
  },
  guideDropStage: {
    alignItems: 'center',
    height: 140,
    justifyContent: 'center',
    position: 'relative',
    width: 156,
  },
  guideDropTarget: {
    alignItems: 'center',
    backgroundColor: '#fff7d7',
    borderColor: '#d8aa36',
    borderRadius: 18,
    borderStyle: 'dashed',
    borderWidth: 2,
    height: 96,
    justifyContent: 'center',
    width: 96,
  },
  guideDropText: {
    color: '#4d3d13',
    fontSize: 15,
    fontWeight: '900',
  },
  guideFingerDot: {
    backgroundColor: '#242424',
    borderColor: '#ffffff',
    borderRadius: 999,
    borderWidth: 3,
    height: 28,
    position: 'absolute',
    right: 32,
    top: 58,
    width: 28,
    zIndex: 2,
  },
  guideImage: {
    height: '100%',
    width: '100%',
  },
  guidePieceLabel: {
    bottom: 4,
    color: '#4d4d4d',
    fontSize: 14,
    fontWeight: '900',
    left: 0,
    position: 'absolute',
    right: 0,
    textAlign: 'center',
  },
  guidePieceThumb: {
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 18,
    borderWidth: 2,
    height: 96,
    left: 12,
    overflow: 'hidden',
    position: 'absolute',
    top: 16,
    width: 96,
  },
  guidePieceThumbSmall: {
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 14,
    borderWidth: 2,
    height: 70,
    overflow: 'hidden',
    position: 'absolute',
    right: -2,
    top: 70,
    width: 70,
  },
  guideStep: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 166,
  },
  guideWrap: {
    alignItems: 'center',
    borderColor: '#242424',
    borderRadius: 18,
    borderWidth: 2,
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 22,
    maxWidth: 900,
    paddingHorizontal: 24,
    paddingVertical: 18,
    width: '96%',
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
