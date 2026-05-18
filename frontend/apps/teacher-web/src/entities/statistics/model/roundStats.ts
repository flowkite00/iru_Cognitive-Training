import type { AreaId } from './areaDetail';

export type RoundScoreTrendDatum = {
  attentionScore: number;
  correctRate: number;
  problem: string;
  reactionMs?: number | null;
  reactionSeconds?: number | null;
};

type WrongGameBaseItem = {
  area: string;
  areaId: AreaId;
  correctRateScore: string;
  game: string;
};

export type WrongGameAnswer = {
  attentionScore?: number | null;
  childAnswer?: string;
  correctAnswer?: string;
  durationMs?: number | null;
  isCorrect?: boolean;
  problem?: string;
  problemId?: number | null;
  problemNumber: number;
  problemResultId?: number;
  reactionMs?: number | null;
  submittedAt?: string | null;
};

export type WrongGameItem =
  | (WrongGameBaseItem & {
      insightItems: string[];
      summary: string;
      type: 'observation';
    })
  | (WrongGameBaseItem & {
      answers: readonly WrongGameAnswer[];
      type: 'answer';
    });

export type RoundGameStats = {
  averageScore: number;
  completionRate: number;
  focusScore: number;
  game: string;
  insight: string;
  summaryPrimaryLabel?: string;
  summaryPrimaryValue?: string;
  summarySecondaryLabel?: string;
  summarySecondaryValue?: string;
  trend: RoundScoreTrendDatum[];
  wrongItems: readonly WrongGameItem[];
};

const baseRoundScoreTrendData: RoundScoreTrendDatum[] = [
  { attentionScore: 76, correctRate: 68, problem: '1', reactionSeconds: 3.8 },
  { attentionScore: 82, correctRate: 72, problem: '2', reactionSeconds: 2.9 },
  { attentionScore: 70, correctRate: 64, problem: '3', reactionSeconds: 4.6 },
  { attentionScore: 88, correctRate: 84, problem: '4', reactionSeconds: 1.7 },
  { attentionScore: 74, correctRate: 71, problem: '5', reactionSeconds: 3.3 },
  { attentionScore: 79, correctRate: 78, problem: '6', reactionSeconds: 2.4 },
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
          areaId: 'attention',
          correctRateScore: '정오답률 69점',
          game: '소리 나면 탭하기',
          insightItems: [
            '낮은 음량 신호에서 2문항 미반응',
            '반응 전 대기 시간이 길어질 때 집중 유지가 흔들림',
            '다음 회차는 신호 간 간격을 일정하게 두고 대기 반응을 확인',
          ],
          summary: '정답 선택보다 소리 신호를 기다리는 동안의 주의 유지 흐름을 봐야 합니다.',
          type: 'observation',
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
          answers: [
            {
              childAnswer: '첫 번째 반복 패턴',
              correctAnswer: '첫 번째 반복 패턴',
              isCorrect: true,
              problem: '기준 패턴과 같은 배열 찾기',
              problemNumber: 1,
            },
            {
              childAnswer: '세 번째 반복 패턴',
              correctAnswer: '세 번째 반복 패턴',
              isCorrect: true,
              problem: '색 순서가 같은 패턴 찾기',
              problemNumber: 2,
            },
            {
              childAnswer: '두 번째 반복 패턴',
              correctAnswer: '세 번째 반복 패턴',
              isCorrect: false,
              problem: '반복 패턴 중 위치가 바뀐 항목 찾기',
              problemNumber: 3,
            },
            {
              childAnswer: '네 번째 반복 패턴',
              correctAnswer: '네 번째 반복 패턴',
              isCorrect: true,
              problem: '방향이 같은 패턴 찾기',
              problemNumber: 4,
            },
            {
              childAnswer: '두 번째 반복 패턴',
              correctAnswer: '첫 번째 반복 패턴',
              isCorrect: false,
              problem: '크기 변화가 같은 패턴 찾기',
              problemNumber: 5,
            },
            {
              childAnswer: '세 번째 반복 패턴',
              correctAnswer: '세 번째 반복 패턴',
              isCorrect: true,
              problem: '모양과 색이 모두 같은 패턴 찾기',
              problemNumber: 6,
            },
          ],
          area: '주의력',
          areaId: 'attention',
          correctRateScore: '정오답률 74점',
          game: '패턴 찾기',
          type: 'answer',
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
          answers: [
            {
              childAnswer: '상황에 맞는 반어적 표현',
              correctAnswer: '상황에 맞는 반어적 표현',
              isCorrect: true,
              problem: '반어적 표현의 상황 단서 선택',
              problemNumber: 1,
            },
            {
              childAnswer: '말 그대로의 뜻',
              correctAnswer: '상황에 맞는 반어적 표현',
              isCorrect: false,
              problem: '칭찬처럼 들리지만 불만을 나타내는 문장 이해',
              problemNumber: 2,
            },
            {
              childAnswer: '원인 단서',
              correctAnswer: '원인 단서',
              isCorrect: true,
              problem: '뒤 문장에서 앞 단어의 뜻을 좁히는 단서 찾기',
              problemNumber: 3,
            },
            {
              childAnswer: '장소 단서',
              correctAnswer: '감정 단서',
              isCorrect: false,
              problem: '인물의 감정에 맞는 어휘 의미 고르기',
              problemNumber: 4,
            },
            {
              childAnswer: '문맥상 맞는 뜻',
              correctAnswer: '문맥상 맞는 뜻',
              isCorrect: true,
              problem: '같은 단어의 다른 뜻을 문맥으로 구분하기',
              problemNumber: 5,
            },
          ],
          area: '언어',
          areaId: 'language',
          correctRateScore: '정오답률 78점',
          game: '어휘 맥락 이해 게임',
          type: 'answer',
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
          answers: [
            {
              childAnswer: '행동 뒤의 의도',
              correctAnswer: '행동 뒤의 의도',
              isCorrect: true,
              problem: '등장인물이 물건을 숨긴 이유 추론',
              problemNumber: 1,
            },
            {
              childAnswer: '겉으로 드러난 행동',
              correctAnswer: '행동 뒤의 의도',
              isCorrect: false,
              problem: '등장인물의 숨은 의도 추론 문항',
              problemNumber: 2,
            },
            {
              childAnswer: '다음에 일어날 일',
              correctAnswer: '다음에 일어날 일',
              isCorrect: true,
              problem: '원인과 결과를 보고 다음 상황 말하기',
              problemNumber: 3,
            },
            {
              childAnswer: '배경 장소',
              correctAnswer: '인물의 기분 변화',
              isCorrect: false,
              problem: '대화 뒤에 달라진 인물 마음 추론',
              problemNumber: 4,
            },
            {
              childAnswer: '문제 해결 방법',
              correctAnswer: '문제 해결 방법',
              isCorrect: true,
              problem: '상황에 맞는 해결 행동 고르기',
              problemNumber: 5,
            },
          ],
          area: '언어',
          areaId: 'language',
          correctRateScore: '정오답률 70점',
          game: '추론 말하기',
          type: 'answer',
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
          answers: [
            {
              childAnswer: '괜찮아? 어디 다친 곳은 없어?',
              correctAnswer: '괜찮아? 어디 다친 곳은 없어?',
              isCorrect: true,
              problem: '친구가 넘어진 상황에서 할 말 고르기',
              problemNumber: 1,
            },
            {
              childAnswer: '괜찮아, 다시 해',
              correctAnswer: '괜찮아? 어디 다친 곳은 없어?',
              isCorrect: false,
              problem: '상황 그림 문항: 친구가 넘어졌을 때 할 말 고르기',
              problemNumber: 2,
            },
            {
              childAnswer: '먼저 사과하기',
              correctAnswer: '먼저 사과하기',
              isCorrect: true,
              problem: '장난감이 부딪힌 상황에서 말하기',
              problemNumber: 3,
            },
            {
              childAnswer: '내가 먼저 할래',
              correctAnswer: '같이 나눠서 하자',
              isCorrect: false,
              problem: '친구와 도구를 함께 써야 하는 상황 말하기',
              problemNumber: 4,
            },
            {
              childAnswer: '고마움을 표현하기',
              correctAnswer: '고마움을 표현하기',
              isCorrect: true,
              problem: '도움을 받았을 때 적절한 말 고르기',
              problemNumber: 5,
            },
          ],
          area: '언어',
          areaId: 'language',
          correctRateScore: '정오답률 78점',
          game: '상황에 맞는 말하기',
          type: 'answer',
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
          answers: [
            {
              childAnswer: '이전 위치와 다름',
              correctAnswer: '이전 위치와 다름',
              isCorrect: true,
              problem: '1-back 문항: 이전 위치와 현재 위치 비교',
              problemNumber: 1,
            },
            {
              childAnswer: '이전 위치와 같음',
              correctAnswer: '이전 위치와 같음',
              isCorrect: true,
              problem: '2-back 문항: 두 단계 전 위치와 현재 위치 비교',
              problemNumber: 2,
            },
            {
              childAnswer: '이전 위치와 같음',
              correctAnswer: '이전 위치와 다름',
              isCorrect: false,
              problem: '3-back 문항: 이전 위치와 현재 위치 비교',
              problemNumber: 3,
            },
            {
              childAnswer: '이전 위치와 다름',
              correctAnswer: '이전 위치와 다름',
              isCorrect: true,
              problem: '3-back 문항: 세 단계 전 위치 유지하기',
              problemNumber: 4,
            },
            {
              childAnswer: '이전 위치와 같음',
              correctAnswer: '이전 위치와 다름',
              isCorrect: false,
              problem: '3-back 문항: 직전 위치와 세 단계 전 위치 구분',
              problemNumber: 5,
            },
          ],
          area: '기억력',
          areaId: 'memory',
          correctRateScore: '정오답률 75점',
          game: 'N-Back',
          type: 'answer',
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
          answers: [
            {
              childAnswer: '우측 하단 별 포함',
              correctAnswer: '우측 하단 별 포함',
              isCorrect: true,
              problem: '3개 별 배열에서 빠진 위치 찾기',
              problemNumber: 1,
            },
            {
              childAnswer: '좌측 상단 별 포함',
              correctAnswer: '좌측 상단 별 포함',
              isCorrect: true,
              problem: '4개 별 배열에서 같은 위치 기억하기',
              problemNumber: 2,
            },
            {
              childAnswer: '좌측 하단 별 포함',
              correctAnswer: '우측 하단 별 포함',
              isCorrect: false,
              problem: '5개 별 배열에서 빠진 위치 찾기',
              problemNumber: 3,
            },
            {
              childAnswer: '중앙 별 포함',
              correctAnswer: '중앙 별 포함',
              isCorrect: true,
              problem: '5개 별 배열에서 중심 위치 기억하기',
              problemNumber: 4,
            },
            {
              childAnswer: '우측 상단 별 포함',
              correctAnswer: '좌측 상단 별 포함',
              isCorrect: false,
              problem: '6개 별 배열에서 좌우 위치 구분하기',
              problemNumber: 5,
            },
          ],
          area: '기억력',
          areaId: 'memory',
          correctRateScore: '정오답률 81점',
          game: '별 위치 기억하기',
          type: 'answer',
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
          answers: [
            {
              childAnswer: '3-8-1',
              correctAnswer: '3-8-1',
              isCorrect: true,
              problem: '순방향 3자리 회상',
              problemNumber: 1,
            },
            {
              childAnswer: '7-2-9-4',
              correctAnswer: '7-2-9-4',
              isCorrect: true,
              problem: '순방향 4자리 회상',
              problemNumber: 2,
            },
            {
              childAnswer: '4-2-8-1',
              correctAnswer: '9-4-2-8-1',
              isCorrect: false,
              problem: '역방향 5자리 회상',
              problemNumber: 3,
            },
            {
              childAnswer: '6-1-3-8',
              correctAnswer: '6-1-3-8',
              isCorrect: true,
              problem: '역방향 4자리 회상',
              problemNumber: 4,
            },
            {
              childAnswer: '2-5-7',
              correctAnswer: '2-5-7',
              isCorrect: true,
              problem: '순방향 3자리 재확인',
              problemNumber: 5,
            },
          ],
          area: '기억력',
          areaId: 'memory',
          correctRateScore: '정오답률 68점',
          game: '숫자 기억 순방향/역방향',
          type: 'answer',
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
          answers: [
            {
              childAnswer: '작은 원반 이동 후 큰 원반 이동',
              correctAnswer: '작은 원반 이동 후 큰 원반 이동',
              isCorrect: true,
              problem: '시작 기둥에서 보조 기둥으로 작은 원반 이동',
              problemNumber: 1,
            },
            {
              childAnswer: '큰 원반을 먼저 이동',
              correctAnswer: '작은 원반 이동 후 큰 원반 이동',
              isCorrect: false,
              problem: '규칙 전환 문항: 작은 원반을 먼저 이동',
              problemNumber: 2,
            },
            {
              childAnswer: '중간 원반을 보조 기둥으로 이동',
              correctAnswer: '중간 원반을 보조 기둥으로 이동',
              isCorrect: true,
              problem: '중간 목표 기둥 설정하기',
              problemNumber: 3,
            },
            {
              childAnswer: '큰 원반 위에 작은 원반 올리기',
              correctAnswer: '큰 원반을 목표 기둥으로 이동',
              isCorrect: false,
              problem: '큰 원반 이동 전 필요한 단계 고르기',
              problemNumber: 4,
            },
            {
              childAnswer: '작은 원반을 목표 기둥으로 이동',
              correctAnswer: '작은 원반을 목표 기둥으로 이동',
              isCorrect: true,
              problem: '마지막 원반 정리 순서 선택',
              problemNumber: 5,
            },
          ],
          area: '문제해결',
          areaId: 'problem-solving',
          correctRateScore: '정오답률 80점',
          game: '하노이탑',
          type: 'answer',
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
          answers: [
            {
              childAnswer: '행 규칙과 열 규칙을 모두 만족하는 도형',
              correctAnswer: '행 규칙과 열 규칙을 모두 만족하는 도형',
              isCorrect: true,
              problem: '행 규칙과 열 규칙을 동시에 적용하는 문항',
              problemNumber: 1,
            },
            {
              childAnswer: '행 규칙만 맞는 도형',
              correctAnswer: '행 규칙과 열 규칙을 모두 만족하는 도형',
              isCorrect: false,
              problem: '두 규칙이 겹치는 매트릭스 빈칸 고르기',
              problemNumber: 2,
            },
            {
              childAnswer: '모양 회전 규칙 도형',
              correctAnswer: '모양 회전 규칙 도형',
              isCorrect: true,
              problem: '회전 방향 규칙 적용하기',
              problemNumber: 3,
            },
            {
              childAnswer: '색 변화 규칙만 맞는 도형',
              correctAnswer: '색 변화와 개수 변화가 모두 맞는 도형',
              isCorrect: false,
              problem: '색과 개수 규칙을 함께 적용하기',
              problemNumber: 4,
            },
            {
              childAnswer: '대칭 축이 맞는 도형',
              correctAnswer: '대칭 축이 맞는 도형',
              isCorrect: true,
              problem: '도형 대칭 규칙 찾기',
              problemNumber: 5,
            },
          ],
          area: '문제해결',
          areaId: 'problem-solving',
          correctRateScore: '정오답률 66점',
          game: '레이븐의 점진적 매트릭스',
          type: 'answer',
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
          areaId: 'problem-solving',
          correctRateScore: '정오답률 90점',
          game: '퍼즐 맞추기',
          insightItems: [
            '회전이 필요한 조각에서 1회 재시도',
            '외곽 단서가 있는 조각은 빠르게 맞춤',
            '다음 회차는 회전 조작 전 전체 윤곽을 먼저 확인',
          ],
          summary: '오답보다 조각을 회전하고 재시도하는 풀이 전략이 더 의미 있습니다.',
          type: 'observation',
        },
      ],
    },
  ],
} as const satisfies Record<AreaId, readonly Omit<RoundGameStats, 'trend'>[]>;

export type RoundStatsAreaId = keyof typeof roundGameStatsByArea;

export const roundScoreTrendData = baseRoundScoreTrendData;
export const wrongGameItemByArea = {
  attention: roundGameStatsByArea.attention[0].wrongItems[0],
  language: roundGameStatsByArea.language[2].wrongItems[0],
  memory: roundGameStatsByArea.memory[0].wrongItems[0],
  'problem-solving': roundGameStatsByArea['problem-solving'][0].wrongItems[0],
} satisfies Record<AreaId, WrongGameItem>;
export const wrongGameItems: WrongGameItem[] = Object.values(wrongGameItemByArea);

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
    reactionMs: Math.round(
      Math.max(
        0.3,
        (item.reactionSeconds ?? 0) + (difficultyLevel - 3) * 0.15 + gameIndex * 0.1 + (index % 2 ? -0.08 : 0.12),
      ) * 1000,
    ),
    reactionSeconds: Math.max(
      0.3,
      Number(
        ((item.reactionSeconds ?? 0) + (difficultyLevel - 3) * 0.15 + gameIndex * 0.1 + (index % 2 ? -0.08 : 0.12)).toFixed(1),
      ),
    ),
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
