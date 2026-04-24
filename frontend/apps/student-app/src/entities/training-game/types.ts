export type TrainingAreaId = 'attention' | 'memory' | 'language' | 'problem-solving';

export type TrainingAreaRoute =
  | '/games/attention/index'
  | '/games/memory/index'
  | '/games/language/index'
  | '/games/problem-solving/index';

export type TrainingLayoutSkin = TrainingAreaId;

export type TrainingGameId =
  | 'go-no-go'
  | 'sound-tap'
  | 'shadow-match'
  | 'n-back'
  | 'star-position'
  | 'digit-span'
  | 'vocabulary-context'
  | 'inference-speaking'
  | 'situational-speaking'
  | 'tower-of-hanoi'
  | 'raven-matrices'
  | 'puzzle-match';

export type TrainingGameRoute =
  | '/games/attention/go-no-go'
  | '/games/attention/sound-tap'
  | '/games/attention/shadow-match'
  | '/games/memory/n-back'
  | '/games/memory/star-position'
  | '/games/memory/digit-span'
  | '/games/language/vocabulary-context'
  | '/games/language/inference-speaking'
  | '/games/language/situational-speaking'
  | '/games/problem-solving/tower-of-hanoi'
  | '/games/problem-solving/raven-matrices'
  | '/games/problem-solving/puzzle-match';

export type TrainingGame = {
  id: TrainingGameId;
  order: 1 | 2 | 3;
  title: string;
  route: TrainingGameRoute;
};

export type TrainingArea = {
  id: TrainingAreaId;
  label: string;
  skin: TrainingLayoutSkin;
  games: TrainingGame[];
};
