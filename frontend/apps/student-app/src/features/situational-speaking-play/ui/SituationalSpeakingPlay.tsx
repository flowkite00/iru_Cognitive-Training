import { Image } from 'expo-image';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PanResponderGestureState,
} from 'react-native';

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

type DraggableChoiceProps = {
  choice: SituationalSpeakingChoice;
  disabled: boolean;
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
  area: '언어',
  title: '상황 말하기',
  description: '대화를 보고 알맞은 말을 골라 말풍선으로 옮겨보아요.',
  start: '시작하기',
} as const;

export function SituationalSpeakingPlay({
  choices,
  completeRound,
  currentProblem,
  phase,
  resetSession,
  selectedChoice,
  selectedChoiceId,
  sessionEnded,
  startGame,
}: UseSituationalSpeakingPlayResult) {
  const [isDropTargetActive, setIsDropTargetActive] = useState(false);
  const [gameSize, setGameSize] = useState<GameSize>({ height: 0, width: 0 });

  const isDropTargetActiveRef = useRef(false);
  const dropTargetRectRef = useRef<DropTargetRect | null>(null);
  const dropTargetRef = useRef<View>(null);
  const responsiveStyles = useMemo(() => createResponsiveStyles(gameSize), [gameSize]);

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

      if (!dropTargetRect || selectedChoiceId || sessionEnded) {
        measureDropTarget();
        return;
      }

      if (isPointInsideDropTarget(gestureState.moveX, gestureState.moveY, dropTargetRect)) {
        completeRound(choice);
      }
    },
    [completeRound, measureDropTarget, selectedChoiceId, sessionEnded],
  );

  const handleDragStateChange = useCallback(
    (isActive: boolean, gestureState?: PanResponderGestureState) => {
      if (!isActive || !gestureState || selectedChoiceId || sessionEnded) {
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
    [selectedChoiceId, sessionEnded, updateDropTargetActive],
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

          <Pressable
            accessibilityLabel="start situational speaking session"
            accessibilityRole="button"
            onPress={startGame}
            style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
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
      <View style={[styles.board, responsiveStyles.board]}>
        <View style={[styles.dialogGrid, responsiveStyles.dialogGrid]}>
          <View style={[styles.dialogColumn, responsiveStyles.dialogColumn]}>
            <View style={[styles.speechBubble, responsiveStyles.speechBubble]}>
              <View style={[styles.speechBadge, responsiveStyles.speechBadge]}>
                <Text style={[styles.speechBadgeText, responsiveStyles.speechBadgeText]}>A</Text>
              </View>
              <Text style={[styles.speechText, responsiveStyles.speechText]}>
                {currentProblem.speakerALine}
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
                {selectedChoice?.text ?? '?'}
              </Text>
            </View>

            <View style={[styles.choiceColumn, responsiveStyles.choiceColumn]}>
              {choices.map((choice, index) => (
                <DraggableChoice
                  choice={choice}
                  disabled={!!selectedChoiceId || sessionEnded}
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

        {sessionEnded ? (
          <View style={[styles.finishedOverlay, responsiveStyles.finishedOverlay]}>
            <Text style={[styles.finishedTitle, responsiveStyles.finishedTitle]}>세션 종료</Text>
            <Pressable
              accessibilityLabel="restart situational speaking session"
              accessibilityRole="button"
              onPress={resetSession}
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

function DraggableChoice({
  choice,
  disabled,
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
          pan.setValue({ x: gestureState.dx, y: gestureState.dy });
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
    [choice, disabled, onDragStateChange, onDrop, pan, resetPosition],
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
        {index + 1}. {choice.text}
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
      borderRadius: scaleValue(16, scale),
      borderWidth: Math.max(1, scaleValue(2, scale)),
      minHeight: scaleValue(62, scale),
      paddingHorizontal: scaleValue(18, scale),
      paddingVertical: scaleValue(10, scale),
      shadowRadius: scaleValue(8, scale),
    },
    choiceColumn: {
      gap: scaleValue(12, scale),
      paddingRight: scaleValue(10, scale),
    },
    choiceText: {
      fontSize: scaleValue(17, scale),
      lineHeight: scaleValue(24, scale),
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
    finishedOverlay: {
      borderRadius: scaleValue(22, scale),
      borderWidth: Math.max(1, scaleValue(2, scale)),
      paddingHorizontal: scaleValue(30, scale),
      paddingVertical: scaleValue(24, scale),
    },
    finishedTitle: {
      fontSize: scaleValue(24, scale),
      marginBottom: scaleValue(14, scale),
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
    restartButton: {
      borderRadius: scaleValue(14, scale),
      minWidth: scaleValue(120, scale),
      paddingHorizontal: scaleValue(16, scale),
      paddingVertical: scaleValue(10, scale),
    },
    restartButtonText: {
      fontSize: scaleValue(15, scale),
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

const styles = StyleSheet.create({
  bSpeechBadge: {
    backgroundColor: '#e4e3f1',
  },
  board: {
    backgroundColor: 'transparent',
    borderRadius: 26,
    borderWidth: 0,
    flex: 1,
    overflow: 'hidden',
    padding: 18,
    position: 'relative',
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
  choiceCard: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderColor: '#d6d3e9',
    borderRadius: 16,
    borderWidth: 2,
    elevation: 3,
    justifyContent: 'center',
    minHeight: 62,
    paddingHorizontal: 18,
    paddingVertical: 10,
    shadowColor: '#7c74a3',
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    zIndex: 2,
  },
  choiceCardDisabled: {
    opacity: 0.78,
  },
  choiceCardDragging: {
    elevation: 9,
    opacity: 0.96,
    shadowOpacity: 0.28,
    transform: [{ scale: 1.02 }],
    zIndex: 20,
  },
  choiceCardSelected: {
    backgroundColor: '#fff0c9',
    borderColor: '#c78d2c',
  },
  choiceColumn: {
    flex: 1,
    gap: 12,
    justifyContent: 'center',
    paddingRight: 10,
  },
  choiceText: {
    color: '#171717',
    fontSize: 17,
    fontWeight: '900',
    lineHeight: 24,
    textAlign: 'left',
  },
  centerContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  demoCircle: {
    alignItems: 'center',
    borderColor: '#242424',
    borderRadius: 999,
    borderWidth: 2,
    height: 84,
    justifyContent: 'center',
    width: 84,
  },
  demoCircleText: {
    color: '#242424',
    fontSize: 24,
    fontWeight: '900',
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
  dialogColumn: {
    flex: 1,
    gap: 14,
    minHeight: 0,
  },
  dialogGrid: {
    flex: 1,
    flexDirection: 'row',
    gap: 18,
    minHeight: 0,
  },
  dropBubble: {
    borderColor: '#8f89a7',
    borderStyle: 'dashed',
  },
  dropBubbleActive: {
    backgroundColor: '#fff4ce',
    borderColor: '#c78d2c',
    borderStyle: 'solid',
  },
  dropBubbleFilled: {
    backgroundColor: '#fff4ce',
    borderColor: '#c78d2c',
    borderStyle: 'solid',
  },
  dropPlaceholder: {
    color: '#242424',
    flex: 1,
    fontSize: 40,
    fontWeight: '900',
    lineHeight: 46,
    textAlign: 'center',
  },
  finishedOverlay: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderColor: '#242424',
    borderRadius: 22,
    borderWidth: 2,
    justifyContent: 'center',
    paddingHorizontal: 30,
    paddingVertical: 24,
    position: 'absolute',
    top: '28%',
    zIndex: 20,
  },
  finishedTitle: {
    color: '#242424',
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 14,
  },
  gameShell: {
    flex: 1,
    overflow: 'hidden',
    padding: 10,
  },
  introArea: {
    color: '#9f78a8',
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 8,
    textAlign: 'center',
  },
  introCard: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderColor: '#d6d3e9',
    borderRadius: 22,
    borderWidth: 2,
    justifyContent: 'center',
    maxWidth: 640,
    paddingHorizontal: 30,
    paddingVertical: 26,
    position: 'absolute',
    top: '25%',
    zIndex: 20,
  },
  introDescription: {
    color: '#4d465f',
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 27,
    marginBottom: 24,
    textAlign: 'center',
  },
  introTitle: {
    color: '#242424',
    fontSize: 32,
    fontWeight: '900',
    marginBottom: 12,
    textAlign: 'center',
  },
  restartButton: {
    alignItems: 'center',
    backgroundColor: '#9a8b68',
    borderRadius: 14,
    justifyContent: 'center',
    minWidth: 120,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  restartButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
  },
  sceneImage: {
    height: '100%',
    width: '100%',
  },
  scenePanel: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    minHeight: 0,
  },
  speechBadge: {
    alignItems: 'center',
    backgroundColor: '#f5d8d1',
    borderRadius: 999,
    height: 42,
    justifyContent: 'center',
    marginRight: 12,
    width: 42,
  },
  speechBadgeText: {
    color: '#9f78a8',
    fontSize: 22,
    fontWeight: '900',
  },
  speechBubble: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#e4dfeb',
    borderRadius: 20,
    borderWidth: 2,
    elevation: 3,
    flexDirection: 'row',
    minHeight: 104,
    paddingHorizontal: 20,
    paddingVertical: 16,
    shadowColor: '#7c74a3',
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
  },
  speechText: {
    color: '#111111',
    flex: 1,
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 28,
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
});
