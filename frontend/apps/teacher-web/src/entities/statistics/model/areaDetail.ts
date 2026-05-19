export type AreaId = 'attention' | 'memory' | 'language' | 'problem-solving';
export type AreaGameFilterId = 'all' | 'game-1' | 'game-2' | 'game-3';
export type SpecificAreaGameFilterId = Exclude<AreaGameFilterId, 'all'>;

export const areaGameFilters = [
  { id: 'all', label: '전체' },
  { id: 'game-1', label: '게임 1' },
  { id: 'game-2', label: '게임 2' },
  { id: 'game-3', label: '게임 3' },
] as const satisfies readonly { id: AreaGameFilterId; label: string }[];

const areaGameNames: Record<AreaId, Record<SpecificAreaGameFilterId, string>> = {
  attention: {
    'game-1': 'GO&NO-GO',
    'game-2': '소리 나면 탭하기',
    'game-3': '그림자 찾기',
  },
  memory: {
    'game-1': 'N-Back',
    'game-2': '별 위치 기억하기',
    'game-3': '숫자 기억하기',
  },
  language: {
    'game-1': '어휘 맥락 이해',
    'game-2': '추론 말하기',
    'game-3': '상황에 맞는 말하기',
  },
  'problem-solving': {
    'game-1': '하노이탑',
    'game-2': '레이븐 매트릭스',
    'game-3': '퍼즐 맞추기',
  },
};

export const areaDetailMeta: Record<AreaId, { label: string; summary: string }> = {
  attention: {
    label: '주의력',
    summary: '회차마다 평균을 계산해 정답률, 집중도, 반응 속도의 누적 변화를 봅니다.',
  },
  memory: {
    label: '기억력',
    summary: '회차별 평균으로 기억 수행과 집중 흐름을 비교합니다.',
  },
  language: {
    label: '언어',
    summary: '언어 과제의 회차별 평균 정답률, 집중도, 반응 속도를 게임별로 확인합니다.',
  },
  'problem-solving': {
    label: '문제해결',
    summary: '추론 과제의 회차별 평균 수행과 주의 지표를 함께 살펴봅니다.',
  },
};

const areaOffsetById: Record<AreaId, number> = {
  attention: 0,
  memory: -4,
  language: 3,
  'problem-solving': 6,
};

const gameOffsetById: Record<AreaGameFilterId, number> = {
  all: 0,
  'game-1': 4,
  'game-2': -3,
  'game-3': 2,
};

const difficultyTransitionRounds = {
  attention: {
    all: [4, 8, 12, 15],
    'game-1': [3, 7, 11, 14],
    'game-2': [4, 8, 12, 16],
    'game-3': [5, 9, 13, 17],
  },
  memory: {
    all: [4, 8, 12, 15],
    'game-1': [3, 7, 10, 14],
    'game-2': [4, 8, 11, 15],
    'game-3': [5, 9, 13, 16],
  },
  language: {
    all: [5, 9, 12, 16],
    'game-1': [4, 8, 12, 15],
    'game-2': [5, 10, 13, 17],
    'game-3': [3, 7, 11, 15],
  },
  'problem-solving': {
    all: [4, 8, 12, 16],
    'game-1': [3, 6, 10, 14],
    'game-2': [4, 9, 12, 16],
    'game-3': [5, 8, 13, 17],
  },
} satisfies Record<AreaId, Record<AreaGameFilterId, readonly number[]>>;

export type AreaDetailDatum = {
  accuracy: number;
  awayCount: number;
  concentration: number;
  focusDropCount: number;
  questionCount: number;
  reactionTime: number;
  round: string;
  tooFastResponseCount: number;
};

export type AreaDifficultyTransition = {
  label: string;
  level: 2 | 3 | 4 | 5;
  round: string;
};

export type AreaRobustSummary = {
  accuracyRate: number;
  awayCount: number;
  concentrationOutlier?: AreaDetailDatum;
  focusDropCount: number;
  meanConcentration: number;
  meanReactionTime: number;
  questionCount: number;
  roundCount: number;
  tooFastResponseCount: number;
};

export function getAreaGameFilterLabel(areaId: AreaId, gameId: AreaGameFilterId) {
  if (gameId === 'all') {
    return '전체';
  }

  return areaGameNames[areaId][gameId];
}

export function getAreaDifficultyTransitions(
  areaId: AreaId,
  gameId: AreaGameFilterId,
): AreaDifficultyTransition[] {
  if (gameId === 'all') {
    return [];
  }

  return difficultyTransitionRounds[areaId][gameId].map((round, index) => {
    const level = (index + 2) as AreaDifficultyTransition['level'];

    return {
      label: `${level}단계 시작`,
      level,
      round: `${round}`,
    };
  });
}

function clampMetric(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function buildRoundAverageDatum(
  areaId: AreaId,
  gameId: AreaGameFilterId,
  round: number,
): AreaDetailDatum {
  const areaOffset = areaOffsetById[areaId];
  const gameOffset = gameOffsetById[gameId];
  let correctCount = 0;
  let concentrationTotal = 0;
  let awayCount = 0;
  let focusDropCount = 0;
  let reactionTotal = 0;
  let tooFastResponseCount = 0;
  const questionCount = 50;

  Array.from({ length: questionCount }, (_, index) => {
    const question = index + 1;
    const wave = Math.sin((question + round * 1.3 + areaOffset) * 0.38);
    const roundTrend = round * 0.55;
    const roundReactionShift =
      Math.sin(round * 0.78 + areaOffset * 0.18) * 58 +
      Math.cos(round * 0.42 + gameOffset * 0.12) * 28;
    const questionType = question % 5 === 0 ? 'no-go' : 'go';
    const isCorrect =
      questionType === 'no-go'
        ? Math.cos(question * 0.52 + round * 0.16 + areaOffset) > -0.58
        : Math.sin(question * 0.44 + round * 0.12 + gameOffset) > -0.72;
    const isTooFastResponse =
      (question + round + Math.abs(areaOffset) + Math.abs(gameOffset)) % 23 === 0;
    const reactionTime = isTooFastResponse
      ? 160 + ((question + round) % 4) * 10
      : Math.round(
          clampMetric(
            640 -
              round * 3 +
              areaOffset * 4 -
              gameOffset * 6 +
              roundReactionShift +
              wave * 45 +
              (question % 9) * 5,
            310,
            1250,
          ),
        );
    const concentration = Math.round(
      clampMetric(
        44 +
          roundTrend +
          areaOffset * 0.38 -
          gameOffset * 0.28 +
          Math.cos(question * 0.24 + round * 0.18) * 10,
        18,
        82,
      ),
    );
    const isAway = concentration < 30 || (question + round * 2 + Math.abs(areaOffset)) % 19 === 0;

    correctCount += isCorrect ? 1 : 0;
    awayCount += isAway ? 1 : 0;
    concentrationTotal += concentration;
    focusDropCount += concentration < 38 ? 1 : 0;
    reactionTotal += reactionTime;
    tooFastResponseCount += reactionTime <= 200 ? 1 : 0;
  });

  return {
    accuracy: Math.round((correctCount / questionCount) * 100),
    awayCount,
    concentration: Math.round(concentrationTotal / questionCount),
    focusDropCount,
    questionCount,
    reactionTime: Math.round(reactionTotal / questionCount),
    round: `${round}`,
    tooFastResponseCount,
  };
}

export function buildAreaDetailData(areaId: AreaId, gameId: AreaGameFilterId): AreaDetailDatum[] {
  return Array.from({ length: 18 }, (_, index) =>
    buildRoundAverageDatum(areaId, gameId, index + 1),
  );
}

export function buildAreaRobustSummary(data: AreaDetailDatum[]): AreaRobustSummary {
  if (data.length === 0) {
    return {
      accuracyRate: 0,
      awayCount: 0,
      focusDropCount: 0,
      meanConcentration: 0,
      meanReactionTime: 0,
      questionCount: 0,
      roundCount: 0,
      tooFastResponseCount: 0,
    };
  }

  const latest = data[data.length - 1];
  const concentrationOutlier = data.find((item) => item.focusDropCount >= 8);

  return {
    accuracyRate: latest.accuracy,
    awayCount: latest.awayCount,
    concentrationOutlier,
    focusDropCount: latest.focusDropCount,
    meanConcentration: latest.concentration,
    meanReactionTime: latest.reactionTime,
    questionCount: latest.questionCount,
    roundCount: data.length,
    tooFastResponseCount: latest.tooFastResponseCount,
  };
}
