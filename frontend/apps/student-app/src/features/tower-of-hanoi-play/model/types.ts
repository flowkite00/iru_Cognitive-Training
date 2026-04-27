export type Level = 1 | 2 | 3;
export type Mode = 'forward' | 'reverse';
export type PoleId = 'a' | 'b' | 'c';

export type Disk = {
  color: string;
  id: string;
  size: number;
};

export type PuzzleState = {
  sourcePole: PoleId;
  targetPole: PoleId;
  poles: Record<PoleId, Disk[]>;
};

export type BoardBounds = {
  height: number;
  width: number;
  x: number;
  y: number;
};
