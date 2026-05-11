import type { AreaId } from './areaDetail';

export type LearningRecordType = 'center' | 'homework' | 'inProgress';

export type LearningRecordGame = {
  gameName: string;
  stage: number;
};

export type LearningRecordDatum = {
  date: Date;
  games: Record<AreaId, LearningRecordGame[]>;
  id: string;
  type: LearningRecordType;
};

export const learningRecordTypeLabels: Record<LearningRecordType, string> = {
  center: '상담센터',
  homework: '숙제',
  inProgress: '진행중',
};

const monthlyRecordBlueprints: {
  day: number;
  games: Record<AreaId, LearningRecordGame[]>;
  type: LearningRecordType;
}[] = [
  {
    day: 4,
    type: 'center',
    games: {
      attention: [{ gameName: 'GO NO GO', stage: 3 }],
      memory: [{ gameName: 'N-Back', stage: 2 }],
      language: [{ gameName: '어휘 맥락 이해', stage: 3 }],
      'problem-solving': [{ gameName: '하노이탑', stage: 4 }],
    },
  },
  {
    day: 5,
    type: 'homework',
    games: {
      attention: [{ gameName: '소리나면 탭하기', stage: 2 }],
      memory: [{ gameName: '별 위치 기억', stage: 3 }],
      language: [{ gameName: '추론 말하기', stage: 2 }],
      'problem-solving': [{ gameName: '레이븐 매트릭스', stage: 3 }],
    },
  },
  {
    day: 6,
    type: 'inProgress',
    games: {
      attention: [{ gameName: 'GO NO GO', stage: 3 }],
      memory: [{ gameName: 'N-Back', stage: 2 }],
      language: [{ gameName: '어휘 맥락 이해', stage: 3 }],
      'problem-solving': [{ gameName: '하노이탑', stage: 4 }],
    },
  },
  {
    day: 11,
    type: 'center',
    games: {
      attention: [{ gameName: '패턴 찾기', stage: 3 }],
      memory: [{ gameName: '숫자 기억', stage: 2 }],
      language: [{ gameName: '상황에 맞는 말하기', stage: 3 }],
      'problem-solving': [{ gameName: '퍼즐 맞추기', stage: 3 }],
    },
  },
  {
    day: 12,
    type: 'homework',
    games: {
      attention: [{ gameName: 'GO NO GO', stage: 4 }],
      memory: [{ gameName: '별 위치 기억', stage: 3 }],
      language: [{ gameName: '어휘 맥락 이해', stage: 4 }],
      'problem-solving': [{ gameName: '레이븐 매트릭스', stage: 3 }],
    },
  },
  {
    day: 13,
    type: 'inProgress',
    games: {
      attention: [{ gameName: '소리나면 탭하기', stage: 3 }],
      memory: [{ gameName: 'N-Back', stage: 3 }],
      language: [{ gameName: '추론 말하기', stage: 3 }],
      'problem-solving': [{ gameName: '하노이탑', stage: 4 }],
    },
  },
  {
    day: 18,
    type: 'center',
    games: {
      attention: [{ gameName: '패턴 찾기', stage: 3 }],
      memory: [{ gameName: '숫자 기억', stage: 3 }],
      language: [{ gameName: '상황에 맞는 말하기', stage: 3 }],
      'problem-solving': [{ gameName: '퍼즐 맞추기', stage: 4 }],
    },
  },
  {
    day: 28,
    type: 'homework',
    games: {
      attention: [{ gameName: 'GO NO GO', stage: 4 }],
      memory: [{ gameName: 'N-Back', stage: 3 }],
      language: [{ gameName: '어휘 맥락 이해', stage: 4 }],
      'problem-solving': [{ gameName: '레이븐 매트릭스', stage: 4 }],
    },
  },
];

export function buildLearningRecordData(month: Date): LearningRecordDatum[] {
  return monthlyRecordBlueprints.map(({ day, games, type }) => ({
    date: new Date(month.getFullYear(), month.getMonth(), day),
    games,
    id: `${month.getFullYear()}-${month.getMonth() + 1}-${day}`,
    type,
  }));
}
