import type { GameId, GameIntroContent } from '../types';

export const gameIntroContentMap: Record<GameId, GameIntroContent> = {
  'attention-switch': {
    id: 'attention-switch',
    title: '주의 전환',
    description: '화면에 나타나는 규칙을 확인하고 알맞은 선택지를 빠르게 골라보세요.',
    instruction: '규칙이 바뀔 수 있으니 문제마다 안내를 잘 살펴보세요.',
  },
  calculation: {
    id: 'calculation',
    title: '계산하기',
    description: '제시된 숫자와 연산을 보고 정답을 선택해보세요.',
    instruction: '정확하게 푸는 것을 먼저 목표로 하고, 익숙해지면 속도를 높여보세요.',
  },
  'color-match': {
    id: 'color-match',
    title: '색깔 맞추기',
    description: '단어의 의미와 실제 글자 색이 일치하는지 판단해보세요.',
    instruction: '헷갈리는 자극을 침착하게 구분하는 훈련입니다.',
  },
  'memory-card': {
    id: 'memory-card',
    title: '기억 카드',
    description: '카드의 위치를 기억한 뒤 같은 그림이나 숫자의 짝을 찾아보세요.',
    instruction: '처음에 보인 위치를 머릿속에 떠올리며 선택하면 좋아요.',
  },
  'number-order': {
    id: 'number-order',
    title: '숫자 순서',
    description: '화면에 나타난 숫자를 기억하고 올바른 순서대로 선택해보세요.',
    instruction: '숫자의 위치와 순서를 함께 기억하는 게임입니다.',
  },
  'pattern-memory': {
    id: 'pattern-memory',
    title: '패턴 기억',
    description: '짧게 나타나는 패턴을 기억한 뒤 같은 모양을 다시 만들어보세요.',
    instruction: '패턴이 사라진 뒤에도 위치 관계를 떠올려보세요.',
  },
  'reaction-speed': {
    id: 'reaction-speed',
    title: '반응 속도',
    description: '정해진 신호가 나타나는 순간 최대한 빠르게 반응해보세요.',
    instruction: '너무 빨리 누르면 오답이 될 수 있으니 신호를 확인한 뒤 시작하세요.',
  },
  'sequence-tap': {
    id: 'sequence-tap',
    title: '순서 누르기',
    description: '반짝이는 순서를 기억하고 같은 순서로 버튼을 눌러보세요.',
    instruction: '처음에는 짧은 순서부터 시작해 점점 길어집니다.',
  },
  'shape-match': {
    id: 'shape-match',
    title: '도형 맞추기',
    description: '제시된 도형과 같은 모양을 여러 선택지 중에서 찾아보세요.',
    instruction: '크기나 방향이 달라져도 같은 특징을 찾아내는 훈련입니다.',
  },
  'sound-match': {
    id: 'sound-match',
    title: '소리 맞추기',
    description: '들려주는 소리를 기억하고 같은 소리를 골라보세요.',
    instruction: '소리의 길이와 높낮이를 함께 기억해보세요.',
  },
  'visual-search': {
    id: 'visual-search',
    title: '그림 찾기',
    description: '여러 자극 중에서 목표 그림이나 기호를 빠르게 찾아보세요.',
    instruction: '전체를 훑어보며 목표와 다른 항목을 구분하는 게임입니다.',
  },
  'word-recall': {
    id: 'word-recall',
    title: '단어 기억',
    description: '제시된 단어를 기억한 뒤 다시 떠올리거나 선택해보세요.',
    instruction: '단어를 소리 내어 읽듯이 머릿속으로 반복하면 도움이 됩니다.',
  },
};

export const isGameId = (value: string): value is GameId => {
  return value in gameIntroContentMap;
};
