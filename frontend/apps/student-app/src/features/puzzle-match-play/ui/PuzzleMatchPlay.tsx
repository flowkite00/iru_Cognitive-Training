import { Image } from 'expo-image';
import { useCallback, useMemo, useRef, useState, type RefObject } from 'react';
import {
  Animated,
  ImageBackground,
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  Text,
  View,
  type ImageSourcePropType,
  type PanResponderGestureState,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import leftArrowImage from '@/assets/images/left_arrow.png';
import puzzleMatchBackgroundImage from '@/assets/images/puzzle/puzzle-match-background.png';
import rightArrowImage from '@/assets/images/right_arrow.png';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';

import { styles } from './PuzzleMatchShared.styles';
import type { PuzzleMatchOption } from '../model/types';
import type { UsePuzzleMatchPlayResult } from '../model/usePuzzleMatchPlay';

const DROP_TARGET_HIT_SLOP = 24;

type PuzzleMatchPlayProps = UsePuzzleMatchPlayResult & {
  optionPanelStyle?: StyleProp<ViewStyle>;
  showInstruction?: boolean;
  startPractice?: () => void;
};

type DropTargetRect = {
  height: number;
  width: number;
  x: number;
  y: number;
};

const KOREAN_TEXT = {
  area: '', // 고노고 스타일 인트로에서는 영역 라벨을 노출하지 않습니다.
  description: '', // 예시 블록이 설명 역할을 하므로 상단 설명은 비워둡니다.
  dragHint: '알맞은 조각을 빈칸으로 끌어다 놓아요.',
  guideTarget: '빈칸',
  instruction: '빈칸에 알맞은 조각을 찾아요.',
  start: '시작하기',
  title: '빈칸에 맞는 조각 찾기',
} as const;

export function PuzzleMatchPlay({
  boardImage,
  currentProblem,
  handleOptionSelect,
  introOptionImages,
  isInteractionLocked,
  isPreparingAssets,
  isSessionComplete,
  optionPanelStyle,
  phase,
  selectedChoiceId,
  showInstruction = false,
  startGame,
  startPractice,
}: PuzzleMatchPlayProps) {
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
        onStartPractice={startPractice}
        optionImages={introOptionImages}
      />
    );
  }

  if (!currentProblem) {
    return null;
  }

  return (
    <View style={styles.playContainer}>
      <ImageBackground
        imageStyle={styles.backgroundImage}
        resizeMode="cover"
        source={puzzleMatchBackgroundImage}
        style={styles.backgroundLayer}
      />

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
          showInstruction={showInstruction}
        />
        <PuzzleMatchOptionSection
          dragScale={dragScale}
          isInteractionLocked={isInteractionLocked}
          onDragStateChange={handleDragStateChange}
          onOptionDrop={handleOptionDrop}
          panelStyle={optionPanelStyle}
          options={currentProblem.options}
          selectedChoiceId={selectedChoiceId}
        />
      </View>
    </View>
  );
}

type PuzzleMatchIntroSectionProps = {
  boardImage: ImageSourcePropType;
  isPreparingAssets: boolean;
  onStart: () => void;
  onStartPractice?: () => void;
  optionImages: readonly ImageSourcePropType[];
};

function PuzzleMatchIntroSection({
  boardImage,
  isPreparingAssets,
  onStart,
  onStartPractice,
  optionImages,
}: PuzzleMatchIntroSectionProps) {
  return (
    <View style={styles.introContainer}>
      <HiddenMountedImages sources={[puzzleMatchBackgroundImage]} />
      <Text style={styles.introAreaText}>{KOREAN_TEXT.area}</Text>
      <Text style={styles.introTitle}>{KOREAN_TEXT.title}</Text>
      <Text style={styles.introDescription}>{KOREAN_TEXT.description}</Text>

      <PuzzleMatchMiniGuide boardImage={boardImage} optionImage={optionImages[0] ?? boardImage} />

      <View style={styles.introButtonRow}>
        {onStartPractice ? (
          <Pressable
            accessibilityRole="button"
            disabled={isPreparingAssets}
            onPress={onStartPractice}
            style={({ pressed }) => [
              styles.arrowButton,
              isPreparingAssets && styles.startButtonDisabled,
              pressed && !isPreparingAssets && styles.buttonPressed,
            ]}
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
          accessibilityLabel="start puzzle match game"
          accessibilityRole="button"
          accessibilityState={{ disabled: isPreparingAssets }}
          disabled={isPreparingAssets}
          onPress={onStart}
          style={({ pressed }) => [
            styles.arrowButton,
            isPreparingAssets && styles.startButtonDisabled,
            pressed && !isPreparingAssets && styles.buttonPressed,
          ]}
        >
          <Image
            contentFit="contain"
            pointerEvents="none"
            source={rightArrowImage}
            style={styles.arrowButtonImage}
          />
          <Text style={styles.arrowButtonLabel}>
            {isPreparingAssets ? '준비 중...' : KOREAN_TEXT.start}
          </Text>
        </Pressable>
      </View>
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
      <Image
        contentFit="cover"
        pointerEvents="none"
        source={introIvoryPaperTextureImage}
        style={styles.guideWrapBackground}
      />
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
  showInstruction?: boolean;
};

function PuzzleMatchBoardSection({
  boardImage,
  dropTargetRef,
  isDropTargetActive,
  onLayout,
  showInstruction = false,
}: PuzzleMatchBoardSectionProps) {
  return (
    <View style={styles.leftPanel}>
      {showInstruction ? (
        <View style={styles.titleBlock}>
          <Text style={styles.title}>{KOREAN_TEXT.instruction}</Text>
        </View>
      ) : null}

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
  panelStyle?: StyleProp<ViewStyle>;
  selectedChoiceId: number | null;
};

function PuzzleMatchOptionSection({
  dragScale,
  isInteractionLocked,
  onDragStateChange,
  onOptionDrop,
  options,
  panelStyle,
  selectedChoiceId,
}: PuzzleMatchOptionSectionProps) {
  return (
    <View style={[styles.rightPanel, panelStyle]}>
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


