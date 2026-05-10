export type RoundScoreTrendDatum = {
  attentionScore: number;
  correctRate: number;
  problem: string;
};

export type WrongGameItem = {
  area: string;
  detail: string;
  game: string;
  score: string;
};

export const roundScoreTrendData: RoundScoreTrendDatum[] = [
  { attentionScore: 76, correctRate: 68, problem: '1' },
  { attentionScore: 82, correctRate: 72, problem: '2' },
  { attentionScore: 70, correctRate: 64, problem: '3' },
  { attentionScore: 88, correctRate: 84, problem: '4' },
  { attentionScore: 74, correctRate: 71, problem: '5' },
  { attentionScore: 79, correctRate: 78, problem: '6' },
];

export const wrongGameItems: WrongGameItem[] = [
  {
    area: '주의력',
    detail: 'NO-GO 자극에서 2회 터치',
    game: 'GO / NO-GO',
    score: '정답률 72점',
  },
  {
    area: '기억력',
    detail: '3-back 문항에서 이전 위치 혼동',
    game: 'N-Back',
    score: '정답률 75점',
  },
  {
    area: '문제해결',
    detail: '규칙 전환 문항에서 선택 지연',
    game: '하노이탑',
    score: '완료율 80점',
  },
];

export const aiAnalysisSpecItems = [
  '하루 총평',
  '강점 영역',
  '반복 오답 패턴',
  '다음 회차 제안',
] as const;
