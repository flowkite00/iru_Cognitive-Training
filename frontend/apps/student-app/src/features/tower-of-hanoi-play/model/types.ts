export type Level = 1 | 2 | 3;
export type Mode = 'forward' | 'reverse';
export type PoleId = 'a' | 'b' | 'c';

export type Disk = {
  color: string;
  id: string;
  size: number;
};

export type HanoiPuzzleConfig = {
  difficultyLevel: Level;
  diskCount: number;
  disks: Disk[];
  minMoves: number;
  mode: Mode;
  startPeg: PoleId;
  targetPeg: PoleId;
  timeLimitMs: number;
};

export type PuzzleState = {
  sourcePole: PoleId;
  targetPole: PoleId;
  poles: Record<PoleId, Disk[]>;
};

export type BoardBounds = {
  height: number;
  layoutHeight: number;
  layoutWidth: number;
  width: number;
  x: number;
  y: number;
};
