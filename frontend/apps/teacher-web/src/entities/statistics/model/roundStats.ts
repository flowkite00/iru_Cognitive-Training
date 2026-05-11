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

export type RoundGameStats = {
  averageScore: number;
  completionRate: number;
  focusScore: number;
  game: string;
  insight: string;
  trend: RoundScoreTrendDatum[];
  wrongItems: readonly WrongGameItem[];
};

const baseRoundScoreTrendData: RoundScoreTrendDatum[] = [
  { attentionScore: 76, correctRate: 68, problem: '1' },
  { attentionScore: 82, correctRate: 72, problem: '2' },
  { attentionScore: 70, correctRate: 64, problem: '3' },
  { attentionScore: 88, correctRate: 84, problem: '4' },
  { attentionScore: 74, correctRate: 71, problem: '5' },
  { attentionScore: 79, correctRate: 78, problem: '6' },
];

const roundGameStatsByArea = {
  attention: [
    {
      averageScore: 82,
      completionRate: 91,
      focusScore: 84,
      game: 'GO&NO/GO',
      insight: '억제 자극에서 반응을 멈추는 정확도가 난이도에 크게 영향을 받습니다.',
      wrongItems: [
        {
          area: '주의력',
          detail: 'NO-GO 자극에서 2회 터치',
          game: 'GO&NO/GO',
          score: '정답률 72점',
        },
        {
          area: '주의력',
          detail: '연속 GO 자극 후 멈춤 자극 전환 지연',
          game: 'GO&NO/GO',
          score: '반응 1.8초',
        },
      ],
    },
    {
      averageScore: 76,
      completionRate: 88,
      focusScore: 79,
      game: '소리 나면 탭하기',
      insight: '청각 신호를 기다리는 구간에서 주의 유지 시간이 성과를 가릅니다.',
      wrongItems: [
        {
          area: '주의력',
          detail: '낮은 음량 신호에서 2문항 미반응',
          game: '소리 나면 탭하기',
          score: '정답률 69점',
        },
      ],
    },
    {
      averageScore: 79,
      completionRate: 86,
      focusScore: 81,
      game: '패턴 찾기',
      insight: '유사 패턴을 빠르게 구분할 때 시각 탐색 순서가 흔들립니다.',
      wrongItems: [
        {
          area: '주의력',
          detail: '반복 패턴 중 위치가 바뀐 항목을 혼동',
          game: '패턴 찾기',
          score: '정답률 74점',
        },
      ],
    },
  ],
  language: [
    {
      averageScore: 84,
      completionRate: 93,
      focusScore: 82,
      game: '어휘 맥락 이해 게임',
      insight: '문장 뒤쪽 단서를 읽고 앞선 어휘 의미를 수정하는 문항에서 강점이 있습니다.',
      wrongItems: [
        {
          area: '언어',
          detail: '반어적 표현의 상황 단서 선택 오류',
          game: '어휘 맥락 이해 게임',
          score: '정답률 78점',
        },
      ],
    },
    {
      averageScore: 77,
      completionRate: 87,
      focusScore: 78,
      game: '추론 말하기',
      insight: '원인과 결과를 연결하는 긴 지문에서 답변 시간이 길어집니다.',
      wrongItems: [
        {
          area: '언어',
          detail: '등장인물의 숨은 의도 추론 문항 오답',
          game: '추론 말하기',
          score: '정답률 70점',
        },
      ],
    },
    {
      averageScore: 80,
      completionRate: 90,
      focusScore: 80,
      game: '상황에 맞는 말하기',
      insight: '친숙한 생활 상황에서는 안정적이나 낯선 상황 선택지가 어렵습니다.',
      wrongItems: [
        {
          area: '언어',
          detail: '공공장소 요청 표현 선택 지연',
          game: '상황에 맞는 말하기',
          score: '반응 2.1초',
        },
      ],
    },
  ],
  memory: [
    {
      averageScore: 78,
      completionRate: 89,
      focusScore: 80,
      game: 'N-Back',
      insight: '3-back으로 올라가면 직전 위치와 두 단계 전 위치를 섞는 경향이 보입니다.',
      wrongItems: [
        {
          area: '기억력',
          detail: '3-back 문항에서 이전 위치 혼동',
          game: 'N-Back',
          score: '정답률 75점',
        },
      ],
    },
    {
      averageScore: 83,
      completionRate: 92,
      focusScore: 81,
      game: '별 위치 기억하기',
      insight: '짧은 배열은 안정적이고, 배열 수가 늘어날 때 좌우 반전 오류가 생깁니다.',
      wrongItems: [
        {
          area: '기억력',
          detail: '5개 별 배열에서 우측 하단 위치 누락',
          game: '별 위치 기억하기',
          score: '정답률 81점',
        },
      ],
    },
    {
      averageScore: 75,
      completionRate: 85,
      focusScore: 77,
      game: '숫자 기억 순방향/역방향',
      insight: '역방향 회상에서 첫 숫자를 끝까지 유지하는 전략 연습이 필요합니다.',
      wrongItems: [
        {
          area: '기억력',
          detail: '역방향 5자리 회상에서 첫 자리 누락',
          game: '숫자 기억 순방향/역방향',
          score: '정답률 68점',
        },
      ],
    },
  ],
  'problem-solving': [
    {
      averageScore: 81,
      completionRate: 88,
      focusScore: 79,
      game: '하노이탑',
      insight: '규칙을 이해한 뒤에도 중간 목표를 재설정하는 문항에서 시간이 늘어납니다.',
      wrongItems: [
        {
          area: '문제해결',
          detail: '규칙 전환 문항에서 선택 지연',
          game: '하노이탑',
          score: '완료율 80점',
        },
      ],
    },
    {
      averageScore: 74,
      completionRate: 82,
      focusScore: 76,
      game: '레이븐의 점진적 매트릭스',
      insight: '도형 규칙이 두 개 이상 겹칠 때 한 규칙만 적용하는 오류가 있습니다.',
      wrongItems: [
        {
          area: '문제해결',
          detail: '행 규칙과 열 규칙을 동시에 적용하지 못함',
          game: '레이븐의 점진적 매트릭스',
          score: '정답률 66점',
        },
      ],
    },
    {
      averageScore: 86,
      completionRate: 94,
      focusScore: 83,
      game: '퍼즐 맞추기',
      insight: '부분 단서가 선명한 퍼즐에서는 빠르게 구조를 파악합니다.',
      wrongItems: [
        {
          area: '문제해결',
          detail: '회전이 필요한 조각에서 1회 재시도',
          game: '퍼즐 맞추기',
          score: '완료율 90점',
        },
      ],
    },
  ],
} as const;

export type RoundStatsAreaId = keyof typeof roundGameStatsByArea;

export const roundScoreTrendData = baseRoundScoreTrendData;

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

function clampScore(score: number) {
  return Math.max(0, Math.min(100, Math.round(score)));
}

function getDifficultyLevel(difficulty: string) {
  const level = Number.parseInt(difficulty, 10);

  return Number.isFinite(level) ? level : 1;
}

function buildTrend(gameIndex: number, difficulty: string): RoundScoreTrendDatum[] {
  const difficultyLevel = getDifficultyLevel(difficulty);
  const difficultyOffset = (difficultyLevel - 3) * -3;
  const gameOffset = gameIndex * 2 - 2;

  return baseRoundScoreTrendData.map((item, index) => ({
    attentionScore: clampScore(
      item.attentionScore + difficultyOffset + gameOffset + (index % 2 ? 2 : -1),
    ),
    correctRate: clampScore(
      item.correctRate + difficultyOffset + gameOffset + (index % 3 === 0 ? -2 : 1),
    ),
    problem: item.problem,
  }));
}

export function buildRoundGameStats(
  areaId: RoundStatsAreaId,
  game: string,
  difficulty: string,
): RoundGameStats {
  const areaStats = roundGameStatsByArea[areaId];
  const gameIndex = Math.max(
    0,
    areaStats.findIndex((item) => item.game === game),
  );
  const baseStats = areaStats[gameIndex] ?? areaStats[0];
  const difficultyLevel = getDifficultyLevel(difficulty);
  const difficultyOffset = (difficultyLevel - 3) * -3;

  return {
    ...baseStats,
    averageScore: clampScore(baseStats.averageScore + difficultyOffset),
    completionRate: clampScore(baseStats.completionRate + difficultyOffset / 2),
    focusScore: clampScore(baseStats.focusScore + difficultyOffset),
    trend: buildTrend(gameIndex, difficulty),
  };
}

export const aiAnalysisSpecItems = [
  '하루 총평',
  '강점 영역',
  '반복 오답 패턴',
  '다음 회차 제안',
] as const;
