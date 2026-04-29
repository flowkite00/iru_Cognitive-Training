export type Level = 1 | 2 | 3 | 4 | 5;
export type GameMode = 'forward' | 'backward';
export type Stage = 'intro' | 'playing' | 'transition' | 'finished';
export type RoundOutcome = 'failed' | 'success' | null;

export type Problem = {
  answerSequence: number[];
  audioUrl: string;
  difficultyLevel: number;
  dwellMs: number;
  id: string;
  mode: GameMode;
  order: number;
  sequence: number[];
};

export type SessionProblems = Record<GameMode, Problem[]>;
