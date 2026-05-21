import type {
  BoardBounds,
  Disk,
  HanoiPuzzleConfig,
  Level,
  Mode,
  PoleId,
  PuzzleState,
} from './types';

export const LEVELS: Record<Level, { diskCount: number; minMoves: number }> = {
  1: { diskCount: 2, minMoves: 3 },
  2: { diskCount: 3, minMoves: 7 },
  3: { diskCount: 4, minMoves: 15 },
};

const PAPER_PALETTES = [
  ['#f7b6aa', '#f8d996', '#a9d6c8', '#aebceb'],
  ['#f2aaa0', '#aadcf0', '#b9dea3', '#d6bfee'],
  ['#f5b99d', '#c2e5c5', '#f4d999', '#b7cff2'],
];

export const POLE_IDS: PoleId[] = ['a', 'b', 'c'];
const BOARD_LAYOUT = {
  poles: {
    a: {
      laneLeft: '23.3%',
      dropCenter: 0.268,
    },
    b: {
      laneLeft: '46.4%',
      dropCenter: 0.499,
    },
    c: {
      laneLeft: '72.4%',
      dropCenter: 0.759,
    },
  },
} as const;

const DROP_AREA = {
  bottom: 0.96,
  left: 0.04,
  right: 0.98,
  top: 0.2,
} as const;

const DISK_WIDTHS = [96, 134, 172, 210, 248] as const;

const DISK_LAYOUT = {
  1: {
    stackBase: 0,
    stackStep: 27,
  },
  2: {
    stackBase: 0,
    stackStep: 27,
  },
  3: {
    stackBase: 0,
    stackStep: 27,
  },
} as const;

export function createPuzzle(level: Level, mode: Mode, seed: number): PuzzleState {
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

export function createPuzzleFromConfig(config: HanoiPuzzleConfig): PuzzleState {
  const orderedDisks =
    config.mode === 'forward'
      ? [...config.disks].sort((a, b) => b.size - a.size)
      : [...config.disks].sort((a, b) => a.size - b.size);

  return {
    sourcePole: config.startPeg,
    targetPole: config.targetPeg,
    poles: {
      a: config.startPeg === 'a' ? orderedDisks : [],
      b: config.startPeg === 'b' ? orderedDisks : [],
      c: config.startPeg === 'c' ? orderedDisks : [],
    },
  };
}

export function isValidMove(mode: Mode, movingDisk: Disk, targetTop?: Disk) {
  if (!targetTop) {
    return true;
  }

  if (mode === 'forward') {
    return movingDisk.size < targetTop.size;
  }

  return movingDisk.size > targetTop.size;
}

export function diskBottom(positionIndex: number, level: Level, scale: number) {
  const { stackBase, stackStep } = DISK_LAYOUT[level];
  return scaleValue(positionIndex * stackStep + stackBase, scale);
}

export function diskWidth(size: number, diskCount: number, scale: number) {
  const widths = DISK_WIDTHS.slice(0, diskCount);
  return scaleValue(widths[size - 1] ?? widths[widths.length - 1], scale);
}

export function getPoleFromPoint(moveX: number, moveY: number, bounds: BoardBounds): PoleId | null {
  const relativeX = moveX - bounds.x;
  const relativeY = moveY - bounds.y;

  if (relativeX < 0 || relativeX > bounds.width || relativeY < 0 || relativeY > bounds.height) {
    return null;
  }

  const normalizedX = relativeX / bounds.width;
  const normalizedY = relativeY / bounds.height;

  if (
    normalizedX < DROP_AREA.left ||
    normalizedX > DROP_AREA.right ||
    normalizedY < DROP_AREA.top ||
    normalizedY > DROP_AREA.bottom
  ) {
    return null;
  }

  return POLE_IDS.reduce((nearestPoleId, poleId) => {
    const nearestDistance = Math.abs(
      normalizedX - BOARD_LAYOUT.poles[nearestPoleId].dropCenter,
    );
    const nextDistance = Math.abs(normalizedX - BOARD_LAYOUT.poles[poleId].dropCenter);

    return nextDistance < nearestDistance ? poleId : nearestPoleId;
  }, POLE_IDS[0]);
}

export function getPoleCenterX(poleId: PoleId, bounds: BoardBounds) {
  return bounds.x + bounds.width * BOARD_LAYOUT.poles[poleId].dropCenter;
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

export function createSeed() {
  return Date.now() + Math.floor(Math.random() * 1000);
}

function scaleValue(value: number, scale: number) {
  return Math.round(value * scale);
}

export const POLE_LANE_POSITIONS = {
  a: { left: BOARD_LAYOUT.poles.a.laneLeft },
  b: { left: BOARD_LAYOUT.poles.b.laneLeft },
  c: { left: BOARD_LAYOUT.poles.c.laneLeft },
} as const;
