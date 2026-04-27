import type { TrainingArea, TrainingAreaId, TrainingGame, TrainingGameId } from '../types';

export const TRAINING_AREAS: TrainingArea[] = [
  {
    id: 'attention',
    label: '주의력',
    skin: 'attention',
    games: [
      { id: 'go-no-go', order: 1, title: 'GO&NO/GO', route: '/games/attention/go-no-go' },
      { id: 'sound-tap', order: 2, title: '소리 나면 탭하기', route: '/games/attention/sound-tap' },
      { id: 'shadow-match', order: 3, title: '그림자 찾기', route: '/games/attention/shadow-match' },
    ],
  },
  {
    id: 'memory',
    label: '기억력',
    skin: 'memory',
    games: [
      { id: 'n-back', order: 1, title: 'N-Back', route: '/games/memory/n-back' },
      { id: 'star-position', order: 2, title: '별 위치 기억하기', route: '/games/memory/star-position' },
      { id: 'digit-span', order: 3, title: '숫자 기억 순방향/역방향', route: '/games/memory/digit-span' },
    ],
  },
  {
    id: 'language',
    label: '언어',
    skin: 'language',
    games: [
      {
        id: 'vocabulary-context',
        order: 1,
        title: '어휘 맥락 이해 게임',
        route: '/games/language/vocabulary-context',
      },
      { id: 'inference-speaking', order: 2, title: '추론 말하기', route: '/games/language/inference-speaking' },
      {
        id: 'situational-speaking',
        order: 3,
        title: '상황에 맞는 말하기',
        route: '/games/language/situational-speaking',
      },
    ],
  },
  {
    id: 'problem-solving',
    label: '문제해결',
    skin: 'problem-solving',
    games: [
      { id: 'tower-of-hanoi', order: 1, title: '하노이탑', route: '/games/problem-solving/tower-of-hanoi' },
      {
        id: 'raven-matrices',
        order: 2,
        title: '레이븐의 점진적 매트릭스',
        route: '/games/problem-solving/raven-matrices',
      },
      { id: 'puzzle-match', order: 3, title: '패턴 찾기', route: '/games/problem-solving/puzzle-match' },
    ],
  },
];

export const getTrainingArea = (areaId: TrainingAreaId): TrainingArea => {
  const area = TRAINING_AREAS.find((item) => item.id === areaId);

  if (!area) {
    throw new Error(`Unknown training area: ${areaId}`);
  }

  return area;
};

export const getTrainingGame = (
  areaId: TrainingAreaId,
  gameId?: TrainingGameId,
): TrainingGame | undefined => {
  if (!gameId) {
    return undefined;
  }

  return getTrainingArea(areaId).games.find((game) => game.id === gameId);
};
