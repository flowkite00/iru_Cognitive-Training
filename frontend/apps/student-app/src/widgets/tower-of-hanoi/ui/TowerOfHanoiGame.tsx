import { Image } from 'expo-image';
import { useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import hanoiBoardImage from '@/assets/images/hanoi/hanoi.png';

type Level = 1 | 2 | 3;
type Mode = 'forward' | 'reverse';
type PoleId = 'a' | 'b' | 'c';

type Disk = {
  id: string;
  size: number;
  color: string;
};

type PuzzleState = {
  sourcePole: PoleId;
  targetPole: PoleId;
  poles: Record<PoleId, Disk[]>;
};

type BoardBounds = {
  height: number;
  width: number;
  x: number;
  y: number;
};

type DraggableDiskProps = {
  canDrag: boolean;
  disk: Disk;
  draggingDiskId: string | null;
  level: Level;
  onDragEnd: (moveX: number, moveY: number) => void;
  onDragStart: () => void;
  phaseCleared: boolean;
  positionIndex: number;
  sharedDragPosition: Animated.ValueXY;
  style: Array<object | false>;
};

const LEVELS: Record<Level, { diskCount: number; minMoves: number }> = {
  1: { diskCount: 2, minMoves: 3 },
  2: { diskCount: 3, minMoves: 7 },
  3: { diskCount: 4, minMoves: 15 },
};

const PAPER_PALETTES = [
  ['#f28c7c', '#f4c36a', '#7db7a5', '#7f95d1'],
  ['#e67e6c', '#84c7e4', '#9acb77', '#caa5e8'],
  ['#ef9a6f', '#9fd5a2', '#f0c36b', '#8cb1e8'],
];

const POLE_IDS: PoleId[] = ['a', 'b', 'c'];
const MODE_LABELS: Record<Mode, string> = {
  forward: '정방향',
  reverse: '역방향',
};

const BOARD_LAYOUT = {
  poles: {
    a: {
      laneLeft: '27%',
      dropRange: { start: 0.25, end: 0.36, top: 0.31, bottom: 0.71 },
    },
    b: {
      laneLeft: '48%',
      dropRange: { start: 0.46, end: 0.57, top: 0.31, bottom: 0.71 },
    },
    c: {
      laneLeft: '68.5%',
      dropRange: { start: 0.665, end: 0.775, top: 0.31, bottom: 0.71 },
    },
  },
} as const;

const DISK_WIDTHS = [88, 124, 160, 196] as const;

const DISK_LAYOUT = {
  1: {
    stackBase: 6,
    stackStep: 27,
  },
  2: {
    stackBase: 6,
    stackStep: 27,
  },
  3: {
    stackBase: 6,
    stackStep: 27,
  },
} as const;

export function TowerOfHanoiGame() {
  const [level, setLevel] = useState<Level>(1);
  const [mode, setMode] = useState<Mode>('forward');
  const [moveCount, setMoveCount] = useState(0);
  const [phaseCleared, setPhaseCleared] = useState(false);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [puzzle, setPuzzle] = useState<PuzzleState>(() => createPuzzle(1, 'forward', createSeed()));
  const [boardBounds, setBoardBounds] = useState<BoardBounds | null>(null);
  const [draggingDiskId, setDraggingDiskId] = useState<string | null>(null);
  const [dragSourcePole, setDragSourcePole] = useState<PoleId | null>(null);
  const [dragPosition] = useState(() => new Animated.ValueXY());

  const boardRef = useRef<View>(null);

  const resetPuzzle = (nextLevel: Level = level, nextMode: Mode = mode) => {
    setMoveCount(0);
    setPhaseCleared(false);
    setWarningMessage(null);
    setDraggingDiskId(null);
    setDragSourcePole(null);
    dragPosition.setValue({ x: 0, y: 0 });
    setPuzzle(createPuzzle(nextLevel, nextMode, createSeed()));
  };

  const handleLevelChange = (nextLevel: Level) => {
    setLevel(nextLevel);
    resetPuzzle(nextLevel, mode);
  };

  const handleModeChange = (nextMode: Mode) => {
    setMode(nextMode);
    resetPuzzle(level, nextMode);
  };

  const handleBoardLayout = (event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;

    boardRef.current?.measureInWindow((x, y) => {
      setBoardBounds({ height, width, x, y });
    });
  };

  const completeMove = (sourcePole: PoleId, targetPole: PoleId) => {
    const fromStack = puzzle.poles[sourcePole];
    const toStack = puzzle.poles[targetPole];
    const movingDisk = fromStack[fromStack.length - 1];
    const targetTop = toStack[toStack.length - 1];

    if (!movingDisk) {
      return;
    }

    if (!isValidMove(mode, movingDisk, targetTop)) {
      setWarningMessage(
        mode === 'forward'
          ? '작은 도넛 위에는 큰 도넛을 올릴 수 없어요.'
          : '큰 도넛 위에는 작은 도넛을 올릴 수 없어요.',
      );
      return;
    }

    setWarningMessage(null);

    const nextPoles: Record<PoleId, Disk[]> = {
      a: [...puzzle.poles.a],
      b: [...puzzle.poles.b],
      c: [...puzzle.poles.c],
    };

    nextPoles[sourcePole].pop();
    nextPoles[targetPole].push(movingDisk);

    setPuzzle((current) => ({
      ...current,
      poles: nextPoles,
    }));
    setMoveCount((current) => current + 1);
    setPhaseCleared(nextPoles.c.length === LEVELS[level].diskCount);
  };

  const finishDrag = (moveX: number, moveY: number) => {
    const sourcePole = dragSourcePole;

    dragPosition.stopAnimation();
    dragPosition.setValue({ x: 0, y: 0 });
    setDraggingDiskId(null);
    setDragSourcePole(null);

    if (!sourcePole || !boardBounds) {
      return;
    }

    const targetPole = getPoleFromPoint(moveX, moveY, boardBounds);

    if (!targetPole || targetPole === sourcePole) {
      return;
    }

    completeMove(sourcePole, targetPole);
  };

  return (
    <View style={styles.gameShell}>
      <View style={styles.topRow}>
        <View style={styles.leftControls}>
          {[1, 2, 3].map((item) => {
            const buttonLevel = item as Level;
            const active = level === buttonLevel;

            return (
              <Pressable
                accessibilityLabel={`level ${buttonLevel}`}
                accessibilityRole="button"
                key={buttonLevel}
                onPress={() => handleLevelChange(buttonLevel)}
                style={({ pressed }) => [
                  styles.levelButton,
                  active && styles.levelButtonActive,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={[styles.levelButtonText, active && styles.levelButtonTextActive]}>
                  L{buttonLevel}
                </Text>
              </Pressable>
            );
          })}

          {(['forward', 'reverse'] as Mode[]).map((buttonMode) => {
            const active = mode === buttonMode;

            return (
              <Pressable
                accessibilityLabel={MODE_LABELS[buttonMode]}
                accessibilityRole="button"
                key={buttonMode}
                onPress={() => handleModeChange(buttonMode)}
                style={({ pressed }) => [
                  styles.modeButton,
                  active && styles.modeButtonActive,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={[styles.modeButtonText, active && styles.modeButtonTextActive]}>
                  {MODE_LABELS[buttonMode]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.centerInfo}>
          <Text style={styles.infoText}>이동 {moveCount}</Text>
          <Text style={styles.infoText}>최소 {LEVELS[level].minMoves}</Text>
        </View>
      </View>

      <View
        ref={boardRef}
        onLayout={handleBoardLayout}
        style={styles.board}
      >
        {warningMessage ? (
          <View style={styles.warningBanner}>
            <Text style={styles.warningText}>{warningMessage}</Text>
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
              <Text style={styles.poleHint}>{isSource ? '시작' : '도착'}</Text>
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
                      onDragStart={() => {
                        setDragSourcePole(poleId);
                        setDraggingDiskId(disk.id);
                        dragPosition.setValue({ x: 0, y: 0 });
                      }}
                      phaseCleared={phaseCleared}
                      positionIndex={index}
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
          bottom: diskBottom(positionIndex, level),
          width: diskWidth(disk.size, level),
        },
        canDrag && styles.draggableDisk,
        draggingDiskId === disk.id && {
          transform: sharedDragPosition.getTranslateTransform(),
          zIndex: 20,
        },
        ...style,
      ]}
    >
      <View style={styles.diskShade} />
      <View style={styles.diskGloss} />
      <View style={styles.diskHole} />
      <View style={styles.diskHoleInner} />
    </Animated.View>
  );
}

function createPuzzle(level: Level, mode: Mode, seed: number): PuzzleState {
  const diskCount = LEVELS[level].diskCount;
  const sourcePole = shuffle<PoleId>(['a', 'b'], seed + 1)[0];
  const palette = shuffle(PAPER_PALETTES[seed % PAPER_PALETTES.length], seed + 2);

  const disks = Array.from({ length: diskCount }, (_, index) => ({
    id: `${mode}-${index + 1}`,
    size: index + 1,
    color: palette[index],
  }));

  const orderedDisks = mode === 'forward' ? [...disks].sort((a, b) => b.size - a.size) : [...disks];

  return {
    sourcePole,
    targetPole: 'c',
    poles: {
      a: sourcePole === 'a' ? orderedDisks : [],
      b: sourcePole === 'b' ? orderedDisks : [],
      c: [],
    },
  };
}

function isValidMove(mode: Mode, movingDisk: Disk, targetTop?: Disk) {
  if (!targetTop) {
    return true;
  }

  if (mode === 'forward') {
    return movingDisk.size < targetTop.size;
  }

  return movingDisk.size > targetTop.size;
}

function diskBottom(positionIndex: number, level: Level) {
  const { stackBase, stackStep } = DISK_LAYOUT[level];
  return positionIndex * stackStep + stackBase;
}

function diskWidth(size: number, level: Level) {
  const diskCount = LEVELS[level].diskCount;
  const widths = DISK_WIDTHS.slice(0, diskCount);
  return widths[size - 1] ?? widths[widths.length - 1];
}

function getPoleFromPoint(moveX: number, moveY: number, bounds: BoardBounds): PoleId | null {
  const relativeX = moveX - bounds.x;
  const relativeY = moveY - bounds.y;

  if (relativeX < 0 || relativeX > bounds.width || relativeY < 0 || relativeY > bounds.height) {
    return null;
  }

  const normalizedX = relativeX / bounds.width;
  const normalizedY = relativeY / bounds.height;

  for (const poleId of POLE_IDS) {
    const { start, end, top, bottom } = BOARD_LAYOUT.poles[poleId].dropRange;
    if (
      normalizedX >= start &&
      normalizedX <= end &&
      normalizedY >= top &&
      normalizedY <= bottom
    ) {
      return poleId;
    }
  }

  return null;
}

function shuffle<T>(items: T[], seed: number) {
  const result = [...items];
  let currentSeed = seed;

  for (let index = result.length - 1; index > 0; index -= 1) {
    currentSeed = (currentSeed * 9301 + 49297) % 233280;
    const randomIndex = Math.floor((currentSeed / 233280) * (index + 1));
    const temp = result[index];
    result[index] = result[randomIndex];
    result[randomIndex] = temp;
  }

  return result;
}

function createSeed() {
  return Date.now() + Math.floor(Math.random() * 1000);
}

const styles = StyleSheet.create({
  gameShell: {
    flex: 1,
    justifyContent: 'space-between',
    overflow: 'hidden',
    paddingTop: 8,
  },
  topRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    minHeight: 40,
  },
  leftControls: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  centerInfo: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    minWidth: 0,
  },
  levelButton: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#7f8f67',
    borderRadius: 14,
    borderWidth: 2,
    height: 36,
    justifyContent: 'center',
    width: 48,
  },
  levelButtonActive: {
    backgroundColor: '#7f8f67',
  },
  levelButtonText: {
    color: '#46522f',
    fontSize: 14,
    fontWeight: '800',
  },
  levelButtonTextActive: {
    color: '#ffffff',
  },
  modeButton: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#8d8a67',
    borderRadius: 14,
    borderWidth: 2,
    height: 36,
    justifyContent: 'center',
    minWidth: 74,
    paddingHorizontal: 12,
  },
  modeButtonActive: {
    backgroundColor: '#8d8a67',
  },
  modeButtonText: {
    color: '#58543e',
    fontSize: 13,
    fontWeight: '800',
  },
  modeButtonTextActive: {
    color: '#ffffff',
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
  board: {
    flexShrink: 0,
    marginTop: 0,
    overflow: 'hidden',
    position: 'relative',
    width: '100%',
    aspectRatio: 2.27,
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
    top: 12,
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
  diskStack: {
    alignItems: 'center',
    bottom: '0%',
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

const POLE_LANE_POSITIONS = {
  a: { left: BOARD_LAYOUT.poles.a.laneLeft },
  b: { left: BOARD_LAYOUT.poles.b.laneLeft },
  c: { left: BOARD_LAYOUT.poles.c.laneLeft },
} as const;
