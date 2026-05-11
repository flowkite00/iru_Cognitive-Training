import type { AreaId } from './areaDetail';

export type RoundScoreTrendDatum = {
  attentionScore: number;
  problem: string;
  reactionSpeed: number;
};

type WrongGameBaseItem = {
  area: string;
  areaId: AreaId;
  correctRateScore: string;
  game: string;
};

export type WrongGameItem =
  | (WrongGameBaseItem & {
      insightItems: string[];
      summary: string;
      type: 'observation';
    })
  | (WrongGameBaseItem & {
      childAnswer: string;
      correctAnswer: string;
      isCorrect: boolean;
      problem: string;
      type: 'answer';
    });

export const roundScoreTrendData: RoundScoreTrendDatum[] = [
  { attentionScore: 76, problem: '1', reactionSpeed: 62 },
  { attentionScore: 82, problem: '2', reactionSpeed: 71 },
  { attentionScore: 70, problem: '3', reactionSpeed: 54 },
  { attentionScore: 88, problem: '4', reactionSpeed: 83 },
  { attentionScore: 74, problem: '5', reactionSpeed: 67 },
  { attentionScore: 79, problem: '6', reactionSpeed: 76 },
];

export const wrongGameItemByArea: Record<AreaId, WrongGameItem> = {
  attention: {
    area: '주의력',
    areaId: 'attention',
    correctRateScore: '정오답률 72점',
    game: 'GO / NO-GO',
    insightItems: [
      'NO-GO 자극에서 2회 터치',
      'GO 자극 직후 NO-GO에서 오반응이 집중됨',
      '다음 회차는 자극 간 간격을 넓혀 억제 반응을 확인',
    ],
    summary: '오답만으로 답안을 특정하기보다 억제 반응 패턴을 확인해야 합니다.',
    type: 'observation',
  },
  memory: {
    area: '기억력',
    areaId: 'memory',
    childAnswer: '이전 위치와 같음',
    correctAnswer: '이전 위치와 다름',
    correctRateScore: '정오답률 75점',
    game: 'N-Back',
    isCorrect: false,
    problem: '3-back 문항: 이전 위치와 현재 위치 비교',
    type: 'answer',
  },
  language: {
    area: '언어',
    areaId: 'language',
    childAnswer: '괜찮아, 다시 해',
    correctAnswer: '괜찮아? 어디 다친 곳은 없어?',
    correctRateScore: '정오답률 78점',
    game: '상황에 맞는 말하기',
    isCorrect: false,
    problem: '상황 그림 문항: 친구가 넘어졌을 때 할 말 고르기',
    type: 'answer',
  },
  'problem-solving': {
    area: '문제해결',
    areaId: 'problem-solving',
    childAnswer: '큰 원반을 먼저 이동',
    correctAnswer: '작은 원반 이동 후 큰 원반 이동',
    correctRateScore: '정오답률 80점',
    game: '하노이탑',
    isCorrect: false,
    problem: '규칙 전환 문항: 작은 원반을 먼저 이동',
    type: 'answer',
  },
};

export const wrongGameItems: WrongGameItem[] = Object.values(wrongGameItemByArea);

export const aiAnalysisSpecItems = [
  '하루 총평',
  '강점 영역',
  '반복 오답 패턴',
  '다음 회차 제안',
] as const;
