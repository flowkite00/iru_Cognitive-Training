export const difficultyLevelOptions = ['1단계', '2단계', '3단계', '4단계', '5단계'] as const;

export const difficultyGameOptions = [
  {
    areaLabel: '주의력',
    defaultDifficulty: '3단계',
    defaultGame: 'GO&NO/GO',
    games: ['GO&NO/GO', '소리 나면 탭하기', '패턴 찾기'],
    id: 'attention',
  },
  {
    areaLabel: '기억력',
    defaultDifficulty: '2단계',
    defaultGame: 'N-Back',
    games: ['N-Back', '별 위치 기억하기', '숫자 기억 순방향/역방향'],
    id: 'memory',
  },
  {
    areaLabel: '언어',
    defaultDifficulty: '3단계',
    defaultGame: '어휘 맥락 이해 게임',
    games: ['어휘 맥락 이해 게임', '추론 말하기', '상황에 맞는 말하기'],
    id: 'language',
  },
  {
    areaLabel: '문제해결',
    defaultDifficulty: '3단계',
    defaultGame: '하노이탑',
    games: ['하노이탑', '레이븐의 점진적 매트릭스', '퍼즐 맞추기'],
    id: 'problem-solving',
  },
] as const;

export type DifficultySettingId = (typeof difficultyGameOptions)[number]['id'];
export type DifficultySettingState = Record<
  DifficultySettingId,
  { difficulty: string; game: string }
>;
export type DifficultySettingField = keyof DifficultySettingState[DifficultySettingId];
type DifficultyGameName = (typeof difficultyGameOptions)[number]['games'][number];

const gameMaxDifficulty = {
  'GO&NO/GO': 5,
  'N-Back': 3,
  '레이븐의 점진적 매트릭스': 3,
  '별 위치 기억하기': 5,
  '상황에 맞는 말하기': 4,
  '소리 나면 탭하기': 5,
  '숫자 기억 순방향/역방향': 5,
  '어휘 맥락 이해 게임': 3,
  '추론 말하기': 3,
  '퍼즐 맞추기': 3,
  '패턴 찾기': 4,
  '하노이탑': 3,
} satisfies Record<DifficultyGameName, number>;

const gameDifficultyFallbacks = {
  attention: ['3단계', '2단계', '3단계'],
  language: ['3단계', '3단계', '3단계'],
  memory: ['2단계', '3단계', '2단계'],
  'problem-solving': ['3단계', '3단계', '3단계'],
} satisfies Record<DifficultySettingId, readonly string[]>;

export function createDifficultySettings(): DifficultySettingState {
  return difficultyGameOptions.reduce((settings, item) => {
    settings[item.id] = {
      difficulty: item.defaultDifficulty,
      game: item.defaultGame,
    };

    return settings;
  }, {} as DifficultySettingState);
}

export function getGameDifficulty(
  areaId: DifficultySettingId,
  game: string,
  gameIndex: number,
  settings: DifficultySettingState,
) {
  if (settings[areaId].game === game) {
    return clampDifficultyForGame(settings[areaId].difficulty, game);
  }

  return (
    gameDifficultyFallbacks[areaId][gameIndex] ??
    difficultyGameOptions.find((item) => item.id === areaId)?.defaultDifficulty ??
    '1단계'
  );
}

export function getDifficultyMeterWidth(difficulty: string) {
  const index = difficultyLevelOptions.findIndex((level) => level === difficulty);
  const level = index >= 0 ? index + 1 : 1;

  return `${(level / difficultyLevelOptions.length) * 100}%`;
}

export function toDifficultyOption(level: number) {
  return `${level}단계`;
}

export function getMaxDifficultyForGame(game: string) {
  return gameMaxDifficulty[game as DifficultyGameName] ?? difficultyLevelOptions.length;
}

export function getDifficultyOptionsForGame(game: string) {
  return difficultyLevelOptions.slice(0, getMaxDifficultyForGame(game));
}

export function clampDifficultyForGame(difficulty: string, game: string) {
  const level = Number.parseInt(difficulty, 10);
  const safeLevel = Number.isFinite(level) && level > 0 ? level : 1;
  const maxDifficulty = getMaxDifficultyForGame(game);

  return toDifficultyOption(Math.min(safeLevel, maxDifficulty));
}

export function findPlannerGame(settingId: DifficultySettingId, recommendationGameName: string) {
  const option = difficultyGameOptions.find((item) => item.id === settingId);
  if (!option) {
    return recommendationGameName;
  }

  return option.games.find((game) => game === recommendationGameName) ?? option.defaultGame;
}
