import type { TrainingArea, TrainingAreaId, TrainingGame, TrainingGameId } from '../types';

export const TRAINING_AREAS: TrainingArea[] = [
  {
    id: 'attention',
    label: '주의력',
    skin: 'attention',
    games: [
      {
        guideText: '늑대가 나오면 누르고, 토끼가 나오면 누르지 않아요.',
        id: 'go-no-go',
        order: 1,
        title: 'GO&NO/GO',
        route: '/games/attention/go-no-go',
      },
      {
        guideText: '소리가 나면 빠르게 탭하고, 조용할 때는 기다려요.',
        id: 'sound-tap',
        order: 2,
        title: '소리 나면 탭하기',
        route: '/games/attention/sound-tap',
      },
      {
          guideText: '접은 그림을 펼쳤을 때 빈칸에 맞는 조각을 골라요.',
        id: 'shadow-match',
        order: 3,
        title: '패턴 찾기',
        route: '/games/attention/shadow-match',
      },
    ],
  },
  {
    id: 'memory',
    label: '기억력',
    skin: 'memory',
    games: [
      {
        guideText: '지금 나온 그림이 앞에서 본 그림과 같은지 비교해요.',
        id: 'n-back',
        order: 1,
        title: 'N-Back',
        route: '/games/memory/n-back',
      },
      {
        guideText: '별이 있던 위치를 기억했다가 같은 자리를 눌러요.',
        id: 'star-position',
        order: 2,
        title: '별 위치 기억하기',
        route: '/games/memory/star-position',
      },
      {
        guideText: '들려준 숫자를 잘 기억해서 순서에 맞게 눌러요.',
        id: 'digit-span',
        order: 3,
        title: '숫자 기억 순방향/역방향',
        route: '/games/memory/digit-span',
      },
    ],
  },
  {
    id: 'language',
    label: '언어',
    skin: 'language',
    games: [
      {
        guideText: '문장을 읽고 밑줄 친 낱말의 뜻을 골라요.',
        id: 'vocabulary-context',
        order: 1,
        title: '어휘 맥락 이해 게임',
        route: '/games/language/vocabulary-context',
      },
      {
        guideText: '이야기 속 단서를 보고 알맞은 답을 골라요.',
        id: 'inference-speaking',
        order: 2,
        title: '추론 말하기',
        route: '/games/language/inference-speaking',
      },
      {
        guideText: '상황에 어울리는 말을 골라 말풍선으로 옮겨요.',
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
      {
        guideText: '작은 원반 위에 큰 원반을 올리지 않고 모두 옮겨요.',
        id: 'tower-of-hanoi',
        order: 1,
        title: '하노이탑',
        route: '/games/problem-solving/tower-of-hanoi',
      },
      {
        guideText: '빈칸에 들어갈 알맞은 그림을 찾아요.',
        id: 'raven-matrices',
        order: 2,
        title: '레이븐의 점진적 매트릭스',
        route: '/games/problem-solving/raven-matrices',
      },
      {
        guideText: '퍼즐 조각을 보고 같은 모양을 찾아요.',
        id: 'puzzle-match',
        order: 3,
        title: '패턴 찾기',
        route: '/games/problem-solving/puzzle-match',
      },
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
