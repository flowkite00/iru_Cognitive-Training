import { Image } from 'expo-image';
import { useMemo, type ReactNode } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import hanoiBoardImage from '@/assets/images/hanoi/hanoi.png';
import { GAME_STAGE_WIDTH } from '@/src/shared/ui';

import { POLE_IDS, POLE_LANE_POSITIONS, diskBottom, diskWidth } from '../model/puzzle';
import type { Disk, Level } from '../model/types';
import type { UseTowerOfHanoiPlayResult } from '../model/useTowerOfHanoiPlay';

type ResponsiveStyles = ReturnType<typeof createResponsiveStyles>;

type DraggableDiskProps = {
  canDrag: boolean;
  dragScale: number;
  disk: Disk;
  draggingDiskId: string | null;
  level: Level;
  onDragEnd: (moveX: number, moveY: number) => void;
  onDragStart: () => void;
  phaseCleared: boolean;
  positionIndex: number;
  responsiveStyles: ResponsiveStyles;
  sharedDragPosition: Animated.ValueXY;
};

const RESPONSIVE_BASE_BOARD_WIDTH = 1000;
const MIN_UI_SCALE = 0.66;
const MAX_UI_SCALE = 1.22;

const INTRO_TEXT = {
  area: '문제해결',
  title: '하노이 탑 - 원반 옮기기',
  description: '원반을 하나씩 옮겨요. 모든 원반을 오른쪽 도착 기둥에 차곡차곡 쌓아보세요.',
  ruleMove: '하나씩 옮겨요',
  ruleSmall: '작은 원반 위에 큰 원반은 안 돼요',
  ruleGoal: '도착 기둥에 모두 모아요',
  start: '시작하기',
} as const;

export function TowerOfHanoiPlay({
  boardRef,
  boardDragScale,
  draggingDiskId,
  dragPosition,
  finishDrag,
  handleBoardLayout,
  level,
  minMoves,
  moveCount,
  phase,
  phaseCleared,
  puzzle,
  startGame,
  startDiskDrag,
  warningMessage,
}: UseTowerOfHanoiPlayResult) {
  const responsiveStyles = useMemo(
    () => createResponsiveStyles(GAME_STAGE_WIDTH),
    [],
  );

  if (phase === 'cleared' || phase === 'timed-out') {
    return <View style={[styles.gameShell, responsiveStyles.gameShell]} />;
  }

  if (phase === 'intro') {
    return (
      <View style={[styles.gameShell, responsiveStyles.gameShell]}>
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{INTRO_TEXT.area}</Text>
          <Text style={styles.title}>{INTRO_TEXT.title}</Text>
          <Text style={styles.description}>{INTRO_TEXT.description}</Text>
          <MiniHanoiGuide />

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
              최소 {minMoves}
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
          pointerEvents="none"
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

                  return (
                    <DraggableDisk
                      key={disk.id}
                      canDrag={isTop}
                      dragScale={boardDragScale}
                      disk={disk}
                      draggingDiskId={draggingDiskId}
                      level={level}
                      onDragEnd={finishDrag}
                      onDragStart={() => startDiskDrag(poleId, disk.id)}
                      phaseCleared={phaseCleared}
                      positionIndex={index}
                      responsiveStyles={responsiveStyles}
                      sharedDragPosition={dragPosition}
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

function MiniHanoiGuide() {
  return (
    <View style={styles.guideWrap}>
      <View style={styles.miniBoard}>
        <View style={styles.guideExamples}>
          <View style={[styles.ruleExample, styles.correctExample]}>
            <Text style={styles.exampleTitle}>좋아요!</Text>
            <MiniPole>
              <MiniDisk color="#7db7a5" width={132} />
              <MiniDisk color="#f4c36a" width={100} />
              <MiniDisk color="#f28c7c" width={68} />
            </MiniPole>
            <Text style={styles.exampleCaption}>작은 원반이 위!</Text>
          </View>

          <View style={[styles.ruleExample, styles.wrongExample]}>
            <Text style={styles.exampleTitle}>안 돼요!</Text>
            <MiniPole>
              <MiniDisk color="#f28c7c" width={68} />
              <MiniDisk color="#7db7a5" width={132} />
            </MiniPole>
            <Text style={styles.exampleCaption}>큰 원반은 위에 안 돼요.</Text>
          </View>

          <View style={[styles.ruleExample, styles.completeExample]}>
            <Text style={styles.exampleTitle}>완성!</Text>
            <MiniPole variant="target">
              <MiniDisk color="#7db7a5" width={132} />
              <MiniDisk color="#f4c36a" width={100} />
              <MiniDisk color="#f28c7c" width={68} />
            </MiniPole>
            <Text style={styles.exampleCaption}>도착 기둥에 모아요.</Text>
          </View>
        </View>
      </View>

      <View style={styles.ruleRow}>
        <Text style={styles.ruleText}>{INTRO_TEXT.ruleMove}</Text>
        <Text style={styles.ruleText}>{INTRO_TEXT.ruleSmall}</Text>
        <Text style={styles.ruleText}>{INTRO_TEXT.ruleGoal}</Text>
      </View>
    </View>
  );
}

type MiniPoleProps = {
  children?: ReactNode;
  label?: string;
  variant?: 'source' | 'target';
};

function MiniPole({ children, label, variant }: MiniPoleProps) {
  return (
    <View style={[styles.miniPole, variant === 'target' && styles.targetPole]}>
      <View style={styles.miniRod} />
      <View style={styles.miniDiskStack}>{children}</View>
      <View style={styles.miniBase} />
      {label ? (
        <Text style={[styles.miniPoleLabel, variant === 'target' && styles.targetPoleLabel]}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

type MiniDiskProps = {
  color: string;
  width: number;
};

function MiniDisk({ color, width }: MiniDiskProps) {
  return (
    <View
      style={[
        styles.miniDisk,
        {
          backgroundColor: color,
          width,
        },
      ]}
    >
      <View style={styles.miniDiskGloss} />
    </View>
  );
}

function DraggableDisk({
  canDrag,
  dragScale,
  disk,
  draggingDiskId,
  level,
  onDragEnd,
  onDragStart,
  phaseCleared,
  positionIndex,
  responsiveStyles,
  sharedDragPosition,
}: DraggableDiskProps) {
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => canDrag && !phaseCleared,
        onMoveShouldSetPanResponder: (_event, gestureState) =>
          canDrag &&
          !phaseCleared &&
          (Math.abs(gestureState.dx) > 4 || Math.abs(gestureState.dy) > 4),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          onDragStart();
        },
        onPanResponderMove: (_event, gestureState) => {
          const coordinateScale = dragScale > 0 ? dragScale : 1;
          sharedDragPosition.setValue({
            x: gestureState.dx / coordinateScale,
            y: gestureState.dy / coordinateScale,
          });
        },
        onPanResponderRelease: (_event, gestureState) => {
          onDragEnd(gestureState.moveX, gestureState.moveY);
        },
        onPanResponderTerminate: (_event, gestureState) => {
          onDragEnd(gestureState.moveX, gestureState.moveY);
        },
      }),
    [canDrag, dragScale, onDragEnd, onDragStart, phaseCleared, sharedDragPosition],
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
    marginBottom: 18,
    maxWidth: 620,
    textAlign: 'center',
  },
  arrowText: {
    color: '#242424',
    fontSize: 24,
    fontWeight: '900',
    lineHeight: 28,
  },
  arrowWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
  },
  guideWrap: {
    alignItems: 'center',
    marginBottom: 22,
    width: '100%',
  },
  miniBase: {
    backgroundColor: '#242424',
    borderRadius: 999,
    height: 6,
    width: 136,
  },
  miniBoard: {
    alignItems: 'center',
    borderColor: '#242424',
    borderRadius: 18,
    borderWidth: 2,
    justifyContent: 'center',
    marginBottom: 12,
    maxWidth: 780,
    paddingHorizontal: 20,
    paddingVertical: 12,
    width: '96%',
  },
  miniDisk: {
    alignItems: 'center',
    borderColor: 'rgba(36, 36, 36, 0.28)',
    borderRadius: 999,
    borderWidth: 1.5,
    height: 22,
    justifyContent: 'center',
    marginTop: -2,
    overflow: 'hidden',
  },
  miniDiskGloss: {
    backgroundColor: 'rgba(255, 255, 255, 0.32)',
    borderRadius: 999,
    height: 7,
    left: 12,
    position: 'absolute',
    right: 12,
    top: 4,
  },
  miniDiskStack: {
    alignItems: 'center',
    bottom: 32,
    flexDirection: 'column-reverse',
    justifyContent: 'flex-start',
    minHeight: 80,
    position: 'absolute',
    width: 140,
  },
  miniPole: {
    alignItems: 'center',
    height: 136,
    justifyContent: 'flex-end',
    position: 'relative',
    width: 142,
  },
  guideExamples: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 18,
    justifyContent: 'space-between',
    width: '100%',
  },
  miniPoleLabel: {
    color: '#4d4d4d',
    fontSize: 14,
    fontWeight: '800',
    marginTop: 8,
    textAlign: 'center',
  },
  miniRod: {
    backgroundColor: '#242424',
    borderRadius: 999,
    bottom: 32,
    height: 92,
    position: 'absolute',
    width: 7,
  },
  correctExample: {},
  completeExample: {},
  exampleCaption: {
    color: '#4d4d4d',
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 20,
    marginTop: 8,
    minHeight: 24,
    textAlign: 'center',
  },
  exampleTitle: {
    color: '#242424',
    fontSize: 16,
    fontWeight: '900',
    lineHeight: 22,
    marginBottom: 4,
    textAlign: 'center',
    width: '100%',
  },
  ruleExample: {
    alignItems: 'center',
    flexGrow: 0,
    flexShrink: 0,
    justifyContent: 'center',
    height: 224,
    paddingHorizontal: 8,
    paddingVertical: 10,
    width: 198,
  },
  wrongExample: {},
  ruleRow: {
    alignItems: 'stretch',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    maxWidth: 620,
  },
  ruleText: {
    borderColor: '#242424',
    borderRadius: 14,
    borderWidth: 2,
    color: '#4d4d4d',
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
    textAlign: 'center',
  },
  targetPole: {
  },
  targetPoleLabel: {
    color: '#242424',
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
    zIndex: 0,
  },
  poleLane: {
    alignItems: 'center',
    bottom: '29%',
    justifyContent: 'flex-end',
    position: 'absolute',
    top: '31%',
    width: '7%',
    zIndex: 10,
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
    top: 0,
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
