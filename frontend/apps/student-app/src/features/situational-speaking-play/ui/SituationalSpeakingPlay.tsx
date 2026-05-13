import { Image } from 'expo-image';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Animated,
  ImageBackground,
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  Text,
  View,
  type PanResponderGestureState,
} from 'react-native';

import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import leftArrowImage from '@/assets/images/left_arrow.png';
import rightArrowImage from '@/assets/images/right_arrow.png';
import situationalSpeakingBackgroundImage from '@/assets/images/situational-speaking/situational-speaking-background.png';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';
import { keepKoreanWordsTogether } from '@/src/shared/text/koreanLineBreak';

import { styles } from './SituationalSpeakingShared.styles';
import type { SituationalSpeakingChoice } from '../model/types';
import type { UseSituationalSpeakingPlayResult } from '../model/useSituationalSpeakingPlay';

type DropTargetRect = {
  height: number;
  width: number;
  x: number;
  y: number;
};

type GameSize = {
  height: number;
  width: number;
};

type ResponsiveStyles = ReturnType<typeof createResponsiveStyles>;

type SituationalSpeakingPlayProps = UseSituationalSpeakingPlayResult & {
  startPractice?: () => void;
};

type DraggableChoiceProps = {
  choice: SituationalSpeakingChoice;
  disabled: boolean;
  dragScale: number;
  index: number;
  isSelected: boolean;
  onDrop: (choice: SituationalSpeakingChoice, gestureState: PanResponderGestureState) => void;
  onDragStateChange: (isActive: boolean, gestureState?: PanResponderGestureState) => void;
  responsiveStyles: ResponsiveStyles;
};

const DROP_TARGET_HIT_SLOP = 28;
const RESPONSIVE_BASE_WIDTH = 960;
const RESPONSIVE_BASE_HEIGHT = 460;
const MIN_UI_SCALE = 0.68;
const MAX_UI_SCALE = 1.16;

const INTRO_TEXT = {
  area: '', // 고노고 스타일 인트로에서는 영역 라벨을 노출하지 않습니다.
  title: '상황에 맞는 말하기',
  description: '상황을 보고 어울리는 대답을 골라요.',
  start: '시작하기',
} as const;

const INTRO_DEMO = {
  answer: '고마워.',
  situation: '친구가 장난감을 빌려줬어요.',
} as const;

export function SituationalSpeakingPlay({
  choices,
  completeRound,
  currentProblem,
  isPreparingAssets,
  isQuestionReady,
  phase,
  selectedChoice,
  selectedChoiceId,
  sessionEnded,
  startGame,
  startPractice,
}: SituationalSpeakingPlayProps) {
  const [isDropTargetActive, setIsDropTargetActive] = useState(false);
  const [gameSize, setGameSize] = useState<GameSize>({ height: 0, width: 0 });
  const [dragScale, setDragScale] = useState(1);

  const isDropTargetActiveRef = useRef(false);
  const dropTargetRectRef = useRef<DropTargetRect | null>(null);
  const dropTargetRef = useRef<View>(null);
  const gameShellRef = useRef<View>(null);
  const responsiveStyles = useMemo(() => createResponsiveStyles(gameSize), [gameSize]);
  const situationText = currentProblem.situation.trim();
  const speakerBubbleText =
    situationText.length > 0 ? situationText : currentProblem.speakerALine.trim();

  const updateDropTargetActive = useCallback((nextValue: boolean) => {
    if (isDropTargetActiveRef.current === nextValue) {
      return;
    }

    isDropTargetActiveRef.current = nextValue;
    setIsDropTargetActive(nextValue);
  }, []);

  const measureDropTarget = useCallback(() => {
    dropTargetRef.current?.measureInWindow((x, y, width, height) => {
      dropTargetRectRef.current = { height, width, x, y };
    });
  }, []);

  const handleChoiceDrop = useCallback(
    (choice: SituationalSpeakingChoice, gestureState: PanResponderGestureState) => {
      const dropTargetRect = dropTargetRectRef.current;

      if (!dropTargetRect || !isQuestionReady || selectedChoiceId || sessionEnded) {
        measureDropTarget();
        return;
      }

      if (isPointInsideDropTarget(gestureState.moveX, gestureState.moveY, dropTargetRect)) {
        completeRound(choice);
      }
    },
    [completeRound, isQuestionReady, measureDropTarget, selectedChoiceId, sessionEnded],
  );

  const handleDragStateChange = useCallback(
    (isActive: boolean, gestureState?: PanResponderGestureState) => {
      if (!isActive || !gestureState || !isQuestionReady || selectedChoiceId || sessionEnded) {
        updateDropTargetActive(false);
        return;
      }

      const dropTargetRect = dropTargetRectRef.current;

      if (!dropTargetRect) {
        updateDropTargetActive(false);
        return;
      }

      updateDropTargetActive(
        isPointInsideDropTarget(gestureState.moveX, gestureState.moveY, dropTargetRect),
      );
    },
    [isQuestionReady, selectedChoiceId, sessionEnded, updateDropTargetActive],
  );

  const handleGameLayout = useCallback((event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;
    const nextHeight = Math.round(height);
    const nextWidth = Math.round(width);

    setGameSize((current) =>
      current.height === nextHeight && current.width === nextWidth
        ? current
        : { height: nextHeight, width: nextWidth },
    );

    requestAnimationFrame(() => {
      gameShellRef.current?.measureInWindow((_x, _y, measuredWidth) => {
        const nextDragScale = width > 0 ? measuredWidth / width : 1;
        setDragScale(currentScale =>
          Math.abs(currentScale - nextDragScale) > 0.001 ? nextDragScale : currentScale,
        );
      });
    });
  }, []);

  if (sessionEnded) {
    return <View style={[styles.gameShell, responsiveStyles.gameShell]} />;
  }

  if (phase === 'intro') {
    return (
      <View
        collapsable={false}
        onLayout={handleGameLayout}
        ref={gameShellRef}
        style={[styles.gameShell, responsiveStyles.gameShell]}
      >
        <HiddenMountedImages sources={[situationalSpeakingBackgroundImage]} />
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{INTRO_TEXT.area}</Text>
          <Text style={styles.title}>{INTRO_TEXT.title}</Text>
          <Text style={styles.description}>{keepKoreanWordsTogether(INTRO_TEXT.description)}</Text>

          <SituationalIntroDemo />

          <View style={styles.actionRow}>
            {startPractice ? (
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
            accessibilityLabel="start situational speaking session"
            accessibilityRole="button"
            accessibilityState={{ disabled: isPreparingAssets }}
            disabled={isPreparingAssets}
            onPress={startGame}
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
              {isPreparingAssets ? '준비 중...' : INTRO_TEXT.start}
            </Text>
          </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View
      collapsable={false}
      onLayout={handleGameLayout}
      ref={gameShellRef}
      style={[styles.gameShell, responsiveStyles.gameShell]}
    >
      <ImageBackground
        imageStyle={styles.backgroundImage}
        resizeMode="cover"
        source={situationalSpeakingBackgroundImage}
        style={styles.backgroundLayer}
      />

      <View style={[styles.board, responsiveStyles.board]}>
        <View style={[styles.dialogGrid, responsiveStyles.dialogGrid]}>
          <View style={[styles.dialogColumn, responsiveStyles.dialogColumn]}>
            <View style={[styles.speechBubble, responsiveStyles.speechBubble]}>
              <View style={[styles.speechBadge, responsiveStyles.speechBadge]}>
                <Text style={[styles.speechBadgeText, responsiveStyles.speechBadgeText]}>A</Text>
              </View>
              <Text style={[styles.speechText, responsiveStyles.speechText]}>
                {keepKoreanWordsTogether(speakerBubbleText)}
              </Text>
            </View>

            <View style={styles.scenePanel}>
              <Image
                cachePolicy="memory-disk"
                contentFit="contain"
                source={currentProblem.contextImage}
                style={styles.sceneImage}
              />
            </View>
          </View>

          <View style={[styles.dialogColumn, responsiveStyles.dialogColumn]}>
            <View
              collapsable={false}
              onLayout={measureDropTarget}
              ref={dropTargetRef}
              style={[
                styles.speechBubble,
                responsiveStyles.speechBubble,
                styles.dropBubble,
                isDropTargetActive && styles.dropBubbleActive,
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
              {choices.map((choice, index) => (
                <DraggableChoice
                  choice={choice}
                  disabled={!isQuestionReady || !!selectedChoiceId || sessionEnded}
                  dragScale={dragScale}
                  index={index}
                  isSelected={selectedChoiceId === choice.id}
                  key={choice.id}
                  onDragStateChange={handleDragStateChange}
                  onDrop={handleChoiceDrop}
                  responsiveStyles={responsiveStyles}
                />
              ))}
            </View>
          </View>
        </View>

      </View>
    </View>
  );
}

function SituationalIntroDemo() {
  return (
    <View style={styles.demoConversation}>
      <View style={styles.demoSpeechBubble}>
        <Image
          contentFit="cover"
          pointerEvents="none"
          source={introIvoryPaperTextureImage}
          style={styles.demoSpeechBubbleBackground}
        />
        <Text style={styles.demoSpeakerText}>A</Text>
        <Text style={styles.demoSpeechText}>{keepKoreanWordsTogether(INTRO_DEMO.situation)}</Text>
      </View>
      <View style={[styles.demoSpeechBubble, styles.demoAnswerBubble]}>
        <Image
          contentFit="cover"
          pointerEvents="none"
          source={introIvoryPaperTextureImage}
          style={styles.demoSpeechBubbleBackground}
        />
        <Text style={styles.demoSpeakerText}>B</Text>
        <Text style={styles.demoSpeechText}>{INTRO_DEMO.answer}</Text>
      </View>
    </View>
  );
}

function DraggableChoice({
  choice,
  disabled,
  dragScale,
  index,
  isSelected,
  onDragStateChange,
  onDrop,
  responsiveStyles,
}: DraggableChoiceProps) {
  const pan = useMemo(() => new Animated.ValueXY(), []);
  const [isDragging, setIsDragging] = useState(false);

  const resetPosition = useCallback(() => {
    Animated.spring(pan, {
      bounciness: 4,
      speed: 18,
      toValue: { x: 0, y: 0 },
      useNativeDriver: false,
    }).start();
  }, [pan]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gestureState) =>
          !disabled && (Math.abs(gestureState.dx) > 4 || Math.abs(gestureState.dy) > 4),
        onPanResponderGrant: () => {
          pan.stopAnimation();
          pan.setValue({ x: 0, y: 0 });
          setIsDragging(true);
          onDragStateChange(true);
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
          onDrop(choice, gestureState);
          resetPosition();
        },
        onPanResponderTerminate: () => {
          setIsDragging(false);
          onDragStateChange(false);
          resetPosition();
        },
        onStartShouldSetPanResponder: () => !disabled,
      }),
    [choice, disabled, dragScale, onDragStateChange, onDrop, pan, resetPosition],
  );

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.choiceCard,
        responsiveStyles.choiceCard,
        isSelected && styles.choiceCardSelected,
        disabled && styles.choiceCardDisabled,
        isDragging && styles.choiceCardDragging,
        { transform: pan.getTranslateTransform() },
      ]}
    >
      <Text style={[styles.choiceText, responsiveStyles.choiceText]}>
        {index + 1}. {keepKoreanWordsTogether(choice.text)}
      </Text>
    </Animated.View>
  );
}

function isPointInsideDropTarget(x: number, y: number, target: DropTargetRect) {
  return (
    x >= target.x - DROP_TARGET_HIT_SLOP &&
    x <= target.x + target.width + DROP_TARGET_HIT_SLOP &&
    y >= target.y - DROP_TARGET_HIT_SLOP &&
    y <= target.y + target.height + DROP_TARGET_HIT_SLOP
  );
}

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
    introArea: {
      fontSize: scaleValue(18, scale),
    },
    introCard: {
      borderRadius: scaleValue(22, scale),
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
