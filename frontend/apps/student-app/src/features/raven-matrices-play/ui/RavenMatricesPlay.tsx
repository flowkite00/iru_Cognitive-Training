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

import ravenMatricesBackgroundImage from '@/assets/images/raven/raven-matrices-background.png';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';

import { styles } from './RavenMatricesShared.styles';
import type { RavenMatricesOption } from '../model/types';
import type { UseRavenMatricesPlayResult } from '../model/useRavenMatricesPlay';

const DROP_TARGET_HIT_SLOP = 24;

type RavenMatricesPlayProps = UseRavenMatricesPlayResult & {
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
  area: '문제 해결',
  description: '빈칸에 어울리는 그림을 골라요.',
  instruction: '빈 칸에 어울리는 그림을 끌어다 놓아요.',
  start: '시작하기',
  title: '레이븐 매트릭스 - 빈칸에 맞는 그림 찾기',
} as const;

export function RavenMatricesPlay({
  boardImage,
  currentProblem,
  handleOptionSelect,
  introOptionImages,
  isInteractionLocked,
  isPreparingAssets,
  isSessionComplete,
  optionPanelStyle,
  phase,
  placedChoiceId,
  showInstruction = false,
  startGame,
  startPractice,
}: RavenMatricesPlayProps) {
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
        source={ravenMatricesBackgroundImage}
        style={styles.backgroundLayer}
      />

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
          showInstruction={showInstruction}
        />
        <RavenMatricesOptionSection
          dragScale={dragScale}
          isInteractionLocked={isInteractionLocked}
          onDragStateChange={handleDragStateChange}
          onOptionDrop={handleOptionDrop}
          panelStyle={optionPanelStyle}
          options={currentProblem.options}
          placedChoiceId={placedChoiceId}
        />
      </View>
    </View>
  );
}

type RavenMatricesIntroSectionProps = {
  boardImage: ImageSourcePropType;
  isPreparingAssets: boolean;
  onStart: () => void;
  onStartPractice?: () => void;
  optionImages: readonly ImageSourcePropType[];
};

function RavenMatricesIntroSection({
  boardImage,
  isPreparingAssets,
  onStart,
  onStartPractice,
  optionImages,
}: RavenMatricesIntroSectionProps) {
  return (
    <View style={styles.introContainer}>
      <HiddenMountedImages sources={[ravenMatricesBackgroundImage]} />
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

      <View style={styles.introButtonRow}>
        {onStartPractice ? (
          <Pressable
            accessibilityRole="button"
            disabled={isPreparingAssets}
            onPress={onStartPractice}
            style={({ pressed }) => [
              styles.secondaryButton,
              isPreparingAssets && styles.startButtonDisabled,
              pressed && !isPreparingAssets && styles.buttonPressed,
            ]}
          >
            <Text style={styles.secondaryButtonText}>연습문제</Text>
          </Pressable>
        ) : null}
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
    </View>
  );
}

type RavenMatricesBoardSectionProps = {
  boardImage: ImageSourcePropType;
  dropTargetRef: RefObject<View | null>;
  isDropTargetActive: boolean;
  onLayout: () => void;
  showInstruction?: boolean;
};

function RavenMatricesBoardSection({
  boardImage,
  dropTargetRef,
  isDropTargetActive,
  onLayout,
  showInstruction = false,
}: RavenMatricesBoardSectionProps) {
  return (
    <View style={styles.leftPanel}>
      {showInstruction ? (
        <View style={styles.titleBlock}>
          <Text style={styles.title}>{KOREAN_TEXT.instruction}</Text>
        </View>
      ) : (
        <View style={styles.practiceTitleSpacer} />
      )}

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
  panelStyle?: StyleProp<ViewStyle>;
  placedChoiceId: number | null;
};

function RavenMatricesOptionSection({
  dragScale,
  isInteractionLocked,
  onDragStateChange,
  onOptionDrop,
  options,
  panelStyle,
  placedChoiceId,
}: RavenMatricesOptionSectionProps) {
  return (
    <View style={[styles.rightPanel, panelStyle]}>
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
