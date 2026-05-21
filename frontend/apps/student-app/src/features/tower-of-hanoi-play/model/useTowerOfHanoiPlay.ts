import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Animated, View, type LayoutChangeEvent } from 'react-native';

import {
  requireDifficultyLevel,
  requireNumber,
  requirePositiveNumber,
  requireRecord,
  requireString,
  optionalBoolean,
} from '@/src/features/session-flow/model/backendPayload';
import { createResultTiming } from '@/src/features/session-flow/model/resultTiming';
import {
  getBackendTrainingGamePayload,
  saveAssignedTrainingGameResults,
  setActiveAttentionResultOrderNo,
} from '@/src/features/session-flow/model/store';
import { useTotalTimeLimit } from '@/src/features/session-flow/model/useTotalTimeLimit';
import type {
  GameLayoutTimerStatePair,
  GameProblemResult,
} from '@/src/features/session-flow/types';

import {
  POLE_IDS,
  createPuzzleFromConfig,
  getPoleCenterX,
  getPoleFromPoint,
  isValidMove,
} from './puzzle';
import type {
  BoardBounds,
  Disk,
  HanoiPuzzleConfig,
  Level,
  PoleId,
  PuzzleState,
} from './types';

export type UseTowerOfHanoiPlayResult = {
  boardBounds: BoardBounds | null;
  boardDragScale: number;
  boardRef: RefObject<View | null>;
  draggingDiskId: string | null;
  dragPosition: Animated.ValueXY;
  finishDrag: (moveX: number, moveY: number, translationX?: number) => void;
  handleBoardLayout: (event: LayoutChangeEvent) => void;
  diskCount: number;
  isPaused: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  level: Level;
  minMoves: number;
  moveCount: number;
  phase: 'intro' | 'playing' | 'cleared' | 'timed-out';
  phaseCleared: boolean;
  pauseGame: () => void;
  puzzle: PuzzleState;
  remainingCount: number;
  resumeGame: () => void;
  skipGame: () => void;
  startGame: () => void;
  startDiskDrag: (poleId: PoleId, diskId: string) => void;
  warningMessage: string | null;
};

export type UseTowerOfHanoiPlayOptions = {
  canMove?: boolean;
  config?: HanoiPuzzleConfig;
  disableTimeLimit?: boolean;
  guidedMoves?: boolean;
  initiallyStarted?: boolean;
  persistResults?: boolean;
};

const GUIDED_MOVE_MESSAGE = '지금 안내된 기둥으로 옮겨볼게요.';
const INVALID_FORWARD_MOVE =
  '작은 원반 위에는 큰 원반을 올릴 수 없어요.';
const INVALID_REVERSE_MOVE =
  '큰 원반 위에는 작은 원반을 올릴 수 없어요.';

const DEFAULT_HANOI_DISK_COLORS = ['#f4c36a', '#f29a7b', '#c98be2', '#7db7a5', '#76cfd8'];

export function useTowerOfHanoiPlay(
  options: UseTowerOfHanoiPlayOptions = {},
): UseTowerOfHanoiPlayResult {
  const {
    canMove = true,
    config: configOverride,
    disableTimeLimit = false,
    guidedMoves = false,
    initiallyStarted = false,
    persistResults = true,
  } = options;
  const config = useMemo(() => configOverride ?? readBackendHanoiConfig(), [configOverride]);
  const [hasStarted, setHasStarted] = useState(initiallyStarted);
  const [moveCount, setMoveCount] = useState(0);
  const [phaseCleared, setPhaseCleared] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [puzzle, setPuzzle] = useState<PuzzleState>(() => createPuzzleFromConfig(config));
  const [boardBounds, setBoardBounds] = useState<BoardBounds | null>(null);
  const [draggingDiskId, setDraggingDiskId] = useState<string | null>(null);
  const [dragSourcePole, setDragSourcePole] = useState<PoleId | null>(null);
  const [dragPosition] = useState(() => new Animated.ValueXY());
  const invalidMoveCountRef = useRef(0);
  const startedAtRef = useRef<number | null>(null);
  const pauseStartedAtRef = useRef<number | null>(null);

  const boardRef = useRef<View>(null);

  useEffect(() => {
    if (initiallyStarted && startedAtRef.current === null) {
      startedAtRef.current = Date.now();
    }
  }, [initiallyStarted]);

  const handleBoardLayout = useCallback((event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;

    boardRef.current?.measureInWindow((x, y, measuredWidth, measuredHeight) => {
      const nextBounds = {
        height: measuredHeight || height,
        layoutHeight: height,
        layoutWidth: width,
        width: measuredWidth || width,
        x,
        y,
      };

      setBoardBounds((current) =>
        current &&
        Math.abs(current.height - nextBounds.height) < 0.5 &&
        Math.abs(current.layoutHeight - nextBounds.layoutHeight) < 0.5 &&
        Math.abs(current.layoutWidth - nextBounds.layoutWidth) < 0.5 &&
        Math.abs(current.width - nextBounds.width) < 0.5 &&
        Math.abs(current.x - nextBounds.x) < 0.5 &&
        Math.abs(current.y - nextBounds.y) < 0.5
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
      return false;
    }

    if (guidedMoves) {
      const guidedMove = getGuidedPracticeMove(puzzle, config.targetPeg);

      if (
        guidedMove &&
        (guidedMove.disk.id !== movingDisk.id || guidedMove.targetPole !== targetPole)
      ) {
        invalidMoveCountRef.current += 1;
        setWarningMessage(GUIDED_MOVE_MESSAGE);
        return false;
      }
    }

    if (!isValidMove(config.mode, movingDisk, targetTop)) {
      invalidMoveCountRef.current += 1;
      setWarningMessage(
        config.mode === 'forward' ? INVALID_FORWARD_MOVE : INVALID_REVERSE_MOVE,
      );
      return false;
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
    setPhaseCleared(nextPoles[config.targetPeg].length === config.diskCount);
    return true;
  };

  const finishDrag = (moveX: number, moveY: number, translationX?: number) => {
    const sourcePole = dragSourcePole;

    dragPosition.stopAnimation();

    if (isPaused || !hasStarted || !canMove || !sourcePole || !boardBounds) {
      dragPosition.setValue({ x: 0, y: 0 });
      setDraggingDiskId(null);
      setDragSourcePole(null);
      return;
    }

    const dropX =
      translationX == null ? moveX : getPoleCenterX(sourcePole, boardBounds) + translationX;
    const targetPole = getPoleFromPoint(dropX, moveY, boardBounds);

    if (!targetPole || targetPole === sourcePole) {
      dragPosition.setValue({ x: 0, y: 0 });
      setDraggingDiskId(null);
      setDragSourcePole(null);
      return;
    }

    const didMove = completeMove(sourcePole, targetPole);

    if (!didMove) {
      dragPosition.setValue({ x: 0, y: 0 });
    } else {
      requestAnimationFrame(() => {
        dragPosition.setValue({ x: 0, y: 0 });
      });
    }

    setDraggingDiskId(null);
    setDragSourcePole(null);
  };

  const startGame = useCallback(() => {
    setMoveCount(0);
    setPhaseCleared(false);
    setTimedOut(false);
    setIsPaused(false);
    setWarningMessage(null);
    invalidMoveCountRef.current = 0;
    startedAtRef.current = Date.now();
    pauseStartedAtRef.current = null;
    if (persistResults) {
      saveAssignedTrainingGameResults('problem-solving', []);
    }
    setPuzzle(createPuzzleFromConfig(config));
    setDraggingDiskId(null);
    setDragSourcePole(null);
    dragPosition.setValue({ x: 0, y: 0 });
    setHasStarted(true);
  }, [config, dragPosition, persistResults]);

  const startDiskDrag = useCallback(
    (poleId: PoleId, diskId: string) => {
      if (isPaused || !hasStarted || !canMove || phaseCleared) {
        return;
      }

      setDragSourcePole(poleId);
      setDraggingDiskId(diskId);
      dragPosition.setValue({ x: 0, y: 0 });
    },
    [canMove, dragPosition, hasStarted, isPaused, phaseCleared],
  );

  const phase = !hasStarted
    ? 'intro'
    : phaseCleared
      ? 'cleared'
      : timedOut
        ? 'timed-out'
        : 'playing';

  useEffect(() => {
    setActiveAttentionResultOrderNo(
      'problem-solving',
      phase === 'playing' && !isPaused ? 1 : null,
    );

    return () => setActiveAttentionResultOrderNo('problem-solving', null);
  }, [isPaused, phase]);

  const finishSessionDueToTime = useCallback(() => {
    if (phase !== 'playing' || isPaused) {
      return;
    }

    dragPosition.stopAnimation();
    dragPosition.setValue({ x: 0, y: 0 });
    setDraggingDiskId(null);
    setDragSourcePole(null);
    setWarningMessage(null);
    const submittedAt = Date.now();
    if (persistResults) {
      saveAssignedTrainingGameResults('problem-solving', [
        toHanoiProblemResult({
          config,
          durationMs: config.timeLimitMs,
          gameStartedAt: startedAtRef.current,
          invalidMoveCount: invalidMoveCountRef.current,
          isSuccess: false,
          moveCount,
          submittedAt,
          trialStartedAt: startedAtRef.current,
        }),
      ]);
    }
    setTimedOut(true);
  }, [config, dragPosition, isPaused, moveCount, persistResults, phase]);

  useTotalTimeLimit({
    durationMs: config.timeLimitMs,
    isRunning: !disableTimeLimit && !isPaused && phase === 'playing',
    onExpire: finishSessionDueToTime,
    preserveRemainingOnStop: true,
    resetKey: 'hanoi-session',
  });

  const pauseGame = useCallback(() => {
    if (isPaused || phase !== 'playing') {
      return;
    }

    dragPosition.stopAnimation();
    dragPosition.setValue({ x: 0, y: 0 });
    setDraggingDiskId(null);
    setDragSourcePole(null);
    setWarningMessage(null);
    pauseStartedAtRef.current = Date.now();
    setIsPaused(true);
  }, [dragPosition, isPaused, phase]);

  const resumeGame = useCallback(() => {
    if (phase !== 'playing') {
      return;
    }

    const pauseStartedAt = pauseStartedAtRef.current;
    if (pauseStartedAt !== null && startedAtRef.current !== null) {
      startedAtRef.current += Date.now() - pauseStartedAt;
    }
    pauseStartedAtRef.current = null;
    setIsPaused(false);
  }, [phase]);

  useEffect(() => {
    if (!phaseCleared) {
      return;
    }

    if (persistResults) {
      const submittedAt = Date.now();
      saveAssignedTrainingGameResults('problem-solving', [
        toHanoiProblemResult({
          config,
          durationMs: submittedAt - (startedAtRef.current ?? submittedAt),
          gameStartedAt: startedAtRef.current,
          invalidMoveCount: invalidMoveCountRef.current,
          isSuccess: true,
          moveCount,
          submittedAt,
          trialStartedAt: startedAtRef.current,
        }),
      ]);
    }
  }, [config, moveCount, persistResults, phaseCleared]);

  return {
    boardBounds,
    boardDragScale:
      boardBounds && boardBounds.layoutWidth > 0
        ? boardBounds.width / boardBounds.layoutWidth
        : 1,
    boardRef,
    draggingDiskId,
    dragPosition,
    finishDrag,
    handleBoardLayout,
    diskCount: config.diskCount,
    isPaused,
    layoutTimer: {
      question: {
        durationMs: disableTimeLimit ? null : config.timeLimitMs,
        isRunning: !disableTimeLimit && !isPaused && phase === 'playing',
        resetKey: 'hanoi-problem',
      },
      total: {
        durationMs: disableTimeLimit ? null : config.timeLimitMs,
        isRunning: !disableTimeLimit && !isPaused && phase === 'playing',
        resetKey: 'hanoi-session',
      },
    },
    level: config.difficultyLevel,
    minMoves: config.minMoves,
    moveCount,
    phase,
    phaseCleared: phaseCleared || timedOut,
    pauseGame,
    puzzle,
    remainingCount: phaseCleared || timedOut ? 0 : 1,
    resumeGame,
    skipGame: finishSessionDueToTime,
    startGame,
    startDiskDrag,
    warningMessage,
  };
}

function toHanoiProblemResult({
  config,
  durationMs,
  gameStartedAt,
  invalidMoveCount,
  isSuccess,
  moveCount,
  submittedAt,
  trialStartedAt,
}: {
  config: HanoiPuzzleConfig;
  durationMs: number;
  gameStartedAt: number | null;
  invalidMoveCount: number;
  isSuccess: boolean;
  moveCount: number;
  submittedAt: number;
  trialStartedAt: number | null;
}): GameProblemResult {
  return {
    answerChangeCount: invalidMoveCount,
    durationMs,
    isCorrect: isSuccess,
    orderNo: 1,
    presentedPayload: JSON.stringify(config),
    problemId: null,
    resultPayload: {
      difficultyLevel: config.difficultyLevel,
      diskCount: config.diskCount,
      invalidMoveCount,
      isSuccess,
      minMoves: config.minMoves,
      moveCount,
      reverseMode: config.mode === 'reverse',
      startPeg: config.startPeg,
      targetPeg: config.targetPeg,
      timeLimitMs: config.timeLimitMs,
    },
    resultType: 'TRIAL',
    selectedAnswer: isSuccess ? 'CLEARED' : 'TIMEOUT',
    ...createResultTiming({
      gameStartedAt,
      submittedAt,
      trialStartedAt,
    }),
  };
}

function getGuidedPracticeMove(puzzle: PuzzleState, targetPole: PoleId) {
  const largeDisk = findDiskBySize(puzzle, 2);
  const smallDisk = findDiskBySize(puzzle, 1);

  if (!largeDisk || !smallDisk) {
    return null;
  }

  if (largeDisk.pole !== targetPole) {
    if (smallDisk.pole === largeDisk.pole || smallDisk.pole === targetPole) {
      return {
        disk: smallDisk.disk,
        targetPole: getSparePole(largeDisk.pole, targetPole),
      };
    }

    return {
      disk: largeDisk.disk,
      targetPole,
    };
  }

  if (smallDisk.pole !== targetPole) {
    return {
      disk: smallDisk.disk,
      targetPole,
    };
  }

  return null;
}

function findDiskBySize(puzzle: PuzzleState, size: number) {
  for (const poleId of POLE_IDS) {
    const disk = puzzle.poles[poleId].find((currentDisk) => currentDisk.size === size);

    if (disk) {
      return { disk, pole: poleId };
    }
  }

  return null;
}

function getSparePole(firstPole: PoleId, secondPole: PoleId) {
  return POLE_IDS.find((poleId) => poleId !== firstPole && poleId !== secondPole) ?? 'b';
}

function readBackendHanoiConfig(): HanoiPuzzleConfig {
  const payload = getBackendTrainingGamePayload('problem-solving');
  const data = requireRecord(payload, 'HANOI.payload');
  const context = 'HANOI.payload';
  const difficultyLevel = readDifficultyLevel(data.difficultyLevel);
  const diskCount = requirePositiveNumber(data, 'diskCount', context);
  const disks = Array.isArray(data.disks)
    ? data.disks.map((disk, index) => toHanoiDisk(disk, `${context}.disks[${index}]`))
    : createDefaultHanoiDisks(diskCount);

  if (disks.length < diskCount) {
    throw new Error(`${context}.disks: expected at least ${diskCount} disks.`);
  }

  return {
    difficultyLevel,
    diskCount,
    disks: normalizeHanoiDisks(disks, diskCount),
    minMoves: requirePositiveNumber(data, 'minMoves', context),
    mode: readReverseMode(data) ? 'reverse' : 'forward',
    startPeg: readPeg(requireNumber(data, 'startPeg', context), `${context}.startPeg`),
    targetPeg: readPeg(requireNumber(data, 'targetPeg', context), `${context}.targetPeg`),
    timeLimitMs: requirePositiveNumber(data, 'timeLimitMs', context),
  };
}

function createDefaultHanoiDisks(diskCount: number): Disk[] {
  return Array.from({ length: diskCount }, (_unused, index) => ({
    color: DEFAULT_HANOI_DISK_COLORS[index % DEFAULT_HANOI_DISK_COLORS.length],
    id: `hanoi-${index + 1}`,
    size: index + 1,
  }));
}

function readReverseMode(data: Record<string, unknown>) {
  return optionalBoolean(data, 'reverseMode') ?? false;
}

function normalizeHanoiDisks(disks: Disk[], diskCount: number): Disk[] {
  const selectedDisks = disks.slice(0, diskCount);
  const seenSizes = new Set<number>();
  const hasDistinctSizes = selectedDisks.every((disk) => {
    const isValidSize =
      Number.isInteger(disk.size) &&
      disk.size >= 1 &&
      disk.size <= diskCount &&
      !seenSizes.has(disk.size);

    seenSizes.add(disk.size);
    return isValidSize;
  });

  if (hasDistinctSizes) {
    return selectedDisks;
  }

  return selectedDisks
    .map((disk, index) => ({ disk, index }))
    .sort((first, second) => {
      const sizeDelta = first.disk.size - second.disk.size;
      return sizeDelta === 0 ? first.index - second.index : sizeDelta;
    })
    .map(({ disk }, index) => ({
      ...disk,
      size: index + 1,
    }));
}

function toHanoiDisk(disk: unknown, context: string): Disk {
  const backendDisk = requireRecord(disk, context);

  return {
    color: requireString(backendDisk, 'colorCode', context),
    id: String(requireNumber(backendDisk, 'diskId', context)),
    size: requireNumber(backendDisk, 'sizeOrder', context),
  };
}

function readDifficultyLevel(value: unknown): Level {
  return requireDifficultyLevel(value, [1, 2, 3] as const, 'HANOI.payload.difficultyLevel');
}

function readPeg(value: number, context: string): PoleId {
  if (value === 0) {
    return 'a';
  }

  if (value === 1) {
    return 'b';
  }

  if (value === 2) {
    return 'c';
  }

  throw new Error(`${context}: expected 0, 1, or 2.`);
}
