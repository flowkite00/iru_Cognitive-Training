export type GameId =
  | 'attention-switch'
  | 'calculation'
  | 'color-match'
  | 'memory-card'
  | 'number-order'
  | 'pattern-memory'
  | 'reaction-speed'
  | 'sequence-tap'
  | 'shape-match'
  | 'sound-match'
  | 'visual-search'
  | 'word-recall';

export type GameIntroContent = {
  id: GameId;
  title: string;
  description: string;
  instruction?: string;
};
