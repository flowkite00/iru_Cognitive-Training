import { useCallback, useRef, useState, type RefObject } from 'react';
import { Animated, View, type LayoutChangeEvent } from 'react-native';

import { LEVELS, createPuzzle, createSeed, getPoleFromPoint, isValidMove } from './puzzle';
import type { BoardBounds, Disk, Level, Mode, PoleId, PuzzleState } from './types';

export type UseTowerOfHanoiPlayResult = {
  boardBounds: BoardBounds | null;
  boardRef: RefObject<View | null>;
  draggingDiskId: string | null;
  dragPosition: Animated.ValueXY;
  finishDrag: (moveX: number, moveY: number) => void;
  handleBoardLayout: (event: LayoutChangeEvent) => void;
  level: Level;
  moveCount: number;
  phase: 'intro' | 'playing' | 'cleared';
  phaseCleared: boolean;
  puzzle: PuzzleState;
  startGame: () => void;
  startDiskDrag: (poleId: PoleId, diskId: string) => void;
  warningMessage: string | null;
};

export function useTowerOfHanoiPlay(): UseTowerOfHanoiPlayResult {
  const level: Level = 1;
  const mode = 'forward' satisfies Mode;
  const [hasStarted, setHasStarted] = useState(false);
  const [moveCount, setMoveCount] = useState(0);
  const [phaseCleared, setPhaseCleared] = useState(false);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [puzzle, setPuzzle] = useState<PuzzleState>(() => createPuzzle(1, 'forward', createSeed()));
  const [boardBounds, setBoardBounds] = useState<BoardBounds | null>(null);
  const [draggingDiskId, setDraggingDiskId] = useState<string | null>(null);
  const [dragSourcePole, setDragSourcePole] = useState<PoleId | null>(null);
  const [dragPosition] = useState(() => new Animated.ValueXY());

  const boardRef = useRef<View>(null);

  const handleBoardLayout = useCallback((event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;

    boardRef.current?.measureInWindow((x, y) => {
      const nextBounds = {
        height: Math.round(height),
        width: Math.round(width),
        x: Math.round(x),
        y: Math.round(y),
      };

      setBoardBounds((current) =>
        current &&
        current.height === nextBounds.height &&
        current.width === nextBounds.width &&
        current.x === nextBounds.x &&
        current.y === nextBounds.y
          ? current
          : nextBounds,
      );
    });
  }, []);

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

    if (!hasStarted || !sourcePole || !boardBounds) {
      return;
    }

    const targetPole = getPoleFromPoint(moveX, moveY, boardBounds);

    if (!targetPole || targetPole === sourcePole) {
      return;
    }

    completeMove(sourcePole, targetPole);
  };


  const startGame = useCallback(() => {
    setMoveCount(0);
    setPhaseCleared(false);
    setWarningMessage(null);
    setPuzzle(createPuzzle(level, mode, createSeed()));
    setDraggingDiskId(null);
    setDragSourcePole(null);
    dragPosition.setValue({ x: 0, y: 0 });
    setHasStarted(true);
  }, [dragPosition, level, mode]);

  const startDiskDrag = useCallback(
    (poleId: PoleId, diskId: string) => {
      if (!hasStarted || phaseCleared) {
        return;
      }

      setDragSourcePole(poleId);
      setDraggingDiskId(diskId);
      dragPosition.setValue({ x: 0, y: 0 });
    },
    [dragPosition, hasStarted, phaseCleared],
  );

  const phase = !hasStarted ? 'intro' : phaseCleared ? 'cleared' : 'playing';

  return {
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
  };
}
