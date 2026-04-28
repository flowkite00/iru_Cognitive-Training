export type AreaId = 'attention' | 'memory' | 'language' | 'problem-solving'

export type GameId =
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
  | 'puzzle-match'

export type GameOrder = 1 | 2 | 3

export type GameMeta = {
  id: GameId
  order: GameOrder
  title: string
  description: string
  route: string
}

export type AreaMeta = {
  id: AreaId
  title: string
  route: string
  tone: string
  games: GameMeta[]
}

export const AREAS: AreaMeta[] = [
  {
    id: 'attention',
    title: '주의력',
    route: '/areas/attention',
    tone: 'mint',
    games: [
      {
        id: 'go-no-go',
        order: 1,
        title: 'GO & NO GO',
        description: 'GO와 NO GO 신호를 구분해 반응을 조절해요.',
        route: '/games/attention/go-no-go',
      },
      {
        id: 'sound-tap',
        order: 2,
        title: '소리 반응 놀이',
        description: '목표 소리를 듣고 빠르게 반응해요.',
        route: '/games/attention/sound-tap',
      },
      {
        id: 'shadow-match',
        order: 3,
        title: '그림자 맞추기',
        description: '문제를 보고 같은 모양의 그림자를 골라요.',
        route: '/games/attention/shadow-match',
      },
    ],
  },
  {
    id: 'memory',
    title: '기억력',
    route: '/areas/memory',
    tone: 'gold',
    games: [
      {
        id: 'n-back',
        order: 1,
        title: 'N-Back',
        description: '앞서 나온 자극을 기억하고 비교해요.',
        route: '/games/memory/n-back',
      },
      {
        id: 'star-position',
        order: 2,
        title: '별 위치 기억',
        description: '별이 나타난 위치를 기억해요.',
        route: '/games/memory/star-position',
      },
      {
        id: 'digit-span',
        order: 3,
        title: '숫자 따라하기',
        description: '숫자를 듣고 순서대로 떠올려요.',
        route: '/games/memory/digit-span',
      },
    ],
  },
  {
    id: 'language',
    title: '언어',
    route: '/areas/language',
    tone: 'rose',
    games: [
      {
        id: 'vocabulary-context',
        order: 1,
        title: '어휘 문맥',
        description: '문장을 보고 어울리는 낱말을 찾아요.',
        route: '/games/language/vocabulary-context',
      },
      {
        id: 'inference-speaking',
        order: 2,
        title: '추론 말하기',
        description: '상황을 보고 알맞은 대답을 골라요.',
        route: '/games/language/inference-speaking',
      },
      {
        id: 'situational-speaking',
        order: 3,
        title: '상황 말하기',
        description: '상황에 맞는 표현을 선택해요.',
        route: '/games/language/situational-speaking',
      },
    ],
  },
  {
    id: 'problem-solving',
    title: '문제해결',
    route: '/areas/problem-solving',
    tone: 'blue',
    games: [
      {
        id: 'tower-of-hanoi',
        order: 1,
        title: '하노이탑',
        description: '규칙에 맞게 원판을 옮겨 목표 기둥에 쌓아요.',
        route: '/games/problem-solving/tower-of-hanoi',
      },
      {
        id: 'raven-matrices',
        order: 2,
        title: '도형 추론',
        description: '규칙을 보고 빈칸에 들어갈 도형을 찾아요.',
        route: '/games/problem-solving/raven-matrices',
      },
      {
        id: 'puzzle-match',
        order: 3,
        title: '퍼즐 맞추기',
        description: '조각의 관계를 보고 알맞은 퍼즐을 선택해요.',
        route: '/games/problem-solving/puzzle-match',
      },
    ],
  },
]

export function getArea(areaId: AreaId) {
  const area = AREAS.find((item) => item.id === areaId)

  if (!area) {
    throw new Error(`Unknown area: ${areaId}`)
  }

  return area
}

export function getGame(areaId: AreaId, gameId?: GameId) {
  if (!gameId) return null

  return getArea(areaId).games.find((game) => game.id === gameId) ?? null
}
