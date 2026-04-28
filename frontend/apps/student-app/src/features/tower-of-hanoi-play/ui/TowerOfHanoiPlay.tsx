import { Image } from 'expo-image';
import { useMemo } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';

import hanoiBoardImage from '@/assets/images/hanoi/hanoi.png';

import {
  LEVELS,
  POLE_IDS,
  POLE_LANE_POSITIONS,
  diskBottom,
  diskWidth,
} from '../model/puzzle';
import type { Disk, Level } from '../model/types';
import type { UseTowerOfHanoiPlayResult } from '../model/useTowerOfHanoiPlay';

type ResponsiveStyles = ReturnType<typeof createResponsiveStyles>;

type DraggableDiskProps = {
  canDrag: boolean;
  disk: Disk;
  draggingDiskId: string | null;
  level: Level;
  onDragEnd: (moveX: number, moveY: number) => void;
  onDragStart: () => void;
  phaseCleared: boolean;
  positionIndex: number;
  responsiveStyles: ResponsiveStyles;
  sharedDragPosition: Animated.ValueXY;
  style: Array<object | false>;
};

const RESPONSIVE_BASE_BOARD_WIDTH = 1000;
const MIN_UI_SCALE = 0.66;
const MAX_UI_SCALE = 1.22;

const INTRO_TEXT = {
  area: '문제해결',
  title: '하노이 탑',
  description: '작은 원반 위에 큰 원반을 올리지 않도록 원반을 옮겨 목표 기둥에 모두 쌓아보세요.',
  start: '시작하기',
} as const;

export function TowerOfHanoiPlay({
  boardBounds,
  boardRef,
  draggingDiskId,
  dragPosition,
  finishDrag,
  handleBoardLayout,
  level,
  moveCount,
  phase,
  phaseCleared,
  puzzle,
  startGame,
  startDiskDrag,
  warningMessage,
}: UseTowerOfHanoiPlayResult) {
  const responsiveStyles = useMemo(
    () => createResponsiveStyles(boardBounds?.width ?? 0),
    [boardBounds?.width],
  );

  if (phase === 'intro') {
    return (
      <View style={[styles.gameShell, responsiveStyles.gameShell]}>
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{INTRO_TEXT.area}</Text>
          <Text style={styles.title}>{INTRO_TEXT.title}</Text>
          <Text style={styles.description}>{INTRO_TEXT.description}</Text>

          <Pressable
            accessibilityLabel="start tower of hanoi session"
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
    <View style={[styles.gameShell, responsiveStyles.gameShell]}>
      <View
        ref={boardRef}
        onLayout={handleBoardLayout}
        style={[styles.board, responsiveStyles.board]}
      >
        <View style={[styles.topRow, responsiveStyles.topRow]}>
          <View style={[styles.centerInfo, responsiveStyles.centerInfo]}>
            <Text style={[styles.infoText, responsiveStyles.infoText]}>이동 {moveCount}</Text>
            <Text style={[styles.infoText, responsiveStyles.infoText]}>
              최소 {LEVELS[level].minMoves}
            </Text>
          </View>
        </View>

        {warningMessage ? (
          <View style={[styles.warningBanner, responsiveStyles.warningBanner]}>
            <Text style={[styles.warningText, responsiveStyles.warningText]}>{warningMessage}</Text>
          </View>
        ) : null}

        <Image
          contentFit="contain"
          contentPosition="bottom center"
          source={hanoiBoardImage}
          style={styles.boardImage}
        />

        {POLE_IDS.map((poleId) => {
          const isSource = poleId === puzzle.sourcePole;
          const isTarget = poleId === puzzle.targetPole;

          if (!isSource && !isTarget) {
            return null;
          }

          return (
            <View
              key={`${poleId}-label`}
              style={[styles.poleLabel, POLE_LANE_POSITIONS[poleId]]}
            >
              <Text style={[styles.poleHint, responsiveStyles.poleHint]}>
                {isSource ? '시작' : '도착'}
              </Text>
            </View>
          );
        })}

        {POLE_IDS.map((poleId) => {
          const stack = puzzle.poles[poleId];
          const topDiskId = stack[stack.length - 1]?.id;

          return (
            <View
              key={poleId}
              style={[styles.poleLane, POLE_LANE_POSITIONS[poleId]]}
            >
              <View style={styles.diskStack}>
                {stack.map((disk, index) => {
                  const isTop = disk.id === topDiskId;
                  const isDragging = draggingDiskId === disk.id;

                  return (
                    <DraggableDisk
                      key={disk.id}
                      canDrag={isTop}
                      disk={disk}
                      draggingDiskId={draggingDiskId}
                      level={level}
                      onDragEnd={finishDrag}
                      onDragStart={() => startDiskDrag(poleId, disk.id)}
                      phaseCleared={phaseCleared}
                      positionIndex={index}
                      responsiveStyles={responsiveStyles}
                      sharedDragPosition={dragPosition}
                      style={[
                        isDragging && {
                          transform: dragPosition.getTranslateTransform(),
                          zIndex: 20,
                        },
                      ]}
                    />
                  );
                })}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );

}

function DraggableDisk({
  canDrag,
  disk,
  draggingDiskId,
  level,
  onDragEnd,
  onDragStart,
  phaseCleared,
  positionIndex,
  responsiveStyles,
  sharedDragPosition,
  style,
}: DraggableDiskProps) {
  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gestureState) =>
          canDrag &&
          !phaseCleared &&
          (Math.abs(gestureState.dx) > 4 || Math.abs(gestureState.dy) > 4),
        onPanResponderGrant: () => {
          onDragStart();
        },
        onPanResponderMove: Animated.event(
          [null, { dx: sharedDragPosition.x, dy: sharedDragPosition.y }],
          { useNativeDriver: false },
        ),
        onPanResponderRelease: (_event, gestureState) => {
          onDragEnd(gestureState.moveX, gestureState.moveY);
        },
        onPanResponderTerminate: (_event, gestureState) => {
          onDragEnd(gestureState.moveX, gestureState.moveY);
        },
      }),
    [canDrag, onDragEnd, onDragStart, phaseCleared, sharedDragPosition],
  );

  return (
    <Animated.View
      {...(canDrag ? responder.panHandlers : {})}
      style={[
        styles.disk,
        {
          backgroundColor: disk.color,
          bottom: diskBottom(positionIndex, level, responsiveStyles.scale),
          width: diskWidth(disk.size, level, responsiveStyles.scale),
        },
        responsiveStyles.disk,
        canDrag && styles.draggableDisk,
        canDrag && responsiveStyles.draggableDisk,
        draggingDiskId === disk.id && {
          transform: sharedDragPosition.getTranslateTransform(),
          zIndex: 20,
        },
        ...style,
      ]}
    >
      <View style={[styles.diskShade, responsiveStyles.diskShade]} />
      <View style={[styles.diskGloss, responsiveStyles.diskGloss]} />
      <View style={[styles.diskHole, responsiveStyles.diskHole]} />
      <View style={[styles.diskHoleInner, responsiveStyles.diskHoleInner]} />
    </Animated.View>
  );
}


function createResponsiveStyles(boardWidth: number) {
  const scale =
    boardWidth > 0
      ? clamp(boardWidth / RESPONSIVE_BASE_BOARD_WIDTH, MIN_UI_SCALE, MAX_UI_SCALE)
      : 1;

  return {
    scale,
    board: {
      borderRadius: scaleValue(8, scale),
    },
    centerInfo: {
      gap: scaleValue(10, scale),
    },
    disk: {
      borderWidth: Math.max(1, scaleValue(2.5, scale)),
      height: scaleValue(28, scale),
    },
    diskGloss: {
      height: scaleValue(7, scale),
      left: scaleValue(10, scale),
      right: scaleValue(10, scale),
      top: scaleValue(4, scale),
    },
    diskHole: {
      height: scaleValue(10, scale),
      width: scaleValue(30, scale),
    },
    diskHoleInner: {
      height: scaleValue(4, scale),
      width: scaleValue(18, scale),
    },
    diskShade: {
      bottom: scaleValue(1, scale),
      left: scaleValue(6, scale),
      right: scaleValue(6, scale),
      top: scaleValue(10, scale),
    },
    draggableDisk: {
      shadowRadius: scaleValue(5, scale),
    },
    gameShell: {
      padding: scaleValue(10, scale),
    },
    infoText: {
      fontSize: scaleValue(13, scale),
    },
    introArea: {
      fontSize: scaleValue(17, scale),
    },
    introCard: {
      borderRadius: scaleValue(18, scale),
      paddingHorizontal: scaleValue(28, scale),
      paddingVertical: scaleValue(24, scale),
    },
    introDescription: {
      fontSize: scaleValue(17, scale),
      lineHeight: scaleValue(25, scale),
      marginBottom: scaleValue(22, scale),
    },
    introTitle: {
      fontSize: scaleValue(30, scale),
      marginBottom: scaleValue(12, scale),
    },
    poleHint: {
      fontSize: scaleValue(15, scale),
    },
    startButton: {
      borderRadius: scaleValue(12, scale),
      minWidth: scaleValue(140, scale),
      paddingHorizontal: scaleValue(20, scale),
      paddingVertical: scaleValue(12, scale),
    },
    startButtonText: {
      fontSize: scaleValue(16, scale),
    },
    topRow: {
      gap: scaleValue(12, scale),
      minHeight: scaleValue(40, scale),
    },
    warningBanner: {
      borderRadius: scaleValue(14, scale),
      borderWidth: Math.max(1, scaleValue(2, scale)),
      paddingHorizontal: scaleValue(14, scale),
      paddingVertical: scaleValue(8, scale),
      top: scaleValue(52, scale),
    },
    warningText: {
      fontSize: scaleValue(13, scale),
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
  gameShell: {
    flex: 1,
    overflow: 'hidden',
    padding: 10,
  },
  topRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    left: 0,
    minHeight: 40,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 30,
  },
  centerInfo: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    minWidth: 0,
  },
  infoText: {
    color: '#5a5a4d',
    fontSize: 13,
    fontWeight: '700',
  },
  buttonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  areaText: {
    color: '#6b9d3e',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 8,
  },
  board: {
    flex: 1,
    marginTop: 0,
    overflow: 'hidden',
    position: 'relative',
    width: '100%',
  },
  centerContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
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
  introArea: {
    color: '#8c6b3f',
    fontSize: 17,
    fontWeight: '900',
    marginBottom: 8,
    textAlign: 'center',
  },
  introCard: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderColor: '#c7a56d',
    borderRadius: 18,
    borderWidth: 2,
    justifyContent: 'center',
    maxWidth: 620,
    paddingHorizontal: 28,
    paddingVertical: 24,
    position: 'absolute',
    top: '18%',
    zIndex: 40,
  },
  introDescription: {
    color: '#5b4a35',
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 25,
    marginBottom: 22,
    textAlign: 'center',
  },
  introTitle: {
    color: '#4c3821',
    fontSize: 30,
    fontWeight: '900',
    marginBottom: 12,
    textAlign: 'center',
  },
  warningBanner: {
    alignSelf: 'center',
    backgroundColor: '#fff2e8',
    borderColor: '#ff9c6e',
    borderRadius: 14,
    borderWidth: 2,
    paddingHorizontal: 14,
    paddingVertical: 8,
    position: 'absolute',
    top: 52,
    zIndex: 30,
  },
  warningText: {
    color: '#ad4e00',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  boardImage: {
    ...StyleSheet.absoluteFillObject,
  },
  poleLane: {
    alignItems: 'center',
    bottom: '29%',
    justifyContent: 'flex-end',
    position: 'absolute',
    top: '31%',
    width: '7%',
  },
  poleHeader: {
    alignItems: 'center',
    borderColor: '#722ed1',
    borderWidth: 1,
    position: 'absolute',
    top: 0,
  },
  poleLabel: {
    alignItems: 'center',
    position: 'absolute',
    top: '20%',
    width: '7%',
  },
  poleHint: {
    color: '#5b4a35',
    fontSize: 15,
    fontWeight: '800',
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
  diskStack: {
    alignItems: 'center',
    bottom: '-5%',
    left: 0,
    position: 'absolute',
    right: 0,
  },
  disk: {
    alignItems: 'center',
    borderColor: 'rgba(112, 82, 50, 0.34)',
    borderRadius: 999,
    borderWidth: 2.5,
    height: 28,
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'absolute',
  },
  draggableDisk: {
    shadowColor: '#604328',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 5,
  },
  diskShade: {
    backgroundColor: 'rgba(0, 0, 0, 0.08)',
    borderRadius: 999,
    bottom: 1,
    left: 6,
    position: 'absolute',
    right: 6,
    top: 10,
  },
  diskGloss: {
    backgroundColor: 'rgba(255, 255, 255, 0.26)',
    borderRadius: 999,
    height: 7,
    left: 10,
    position: 'absolute',
    right: 10,
    top: 4,
  },
  diskHole: {
    backgroundColor: '#fff6dc',
    borderRadius: 999,
    height: 10,
    width: 30,
  },
  diskHoleInner: {
    backgroundColor: 'rgba(184, 142, 98, 0.22)',
    borderRadius: 999,
    height: 4,
    position: 'absolute',
    width: 18,
  },
});
