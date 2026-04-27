import type { VocabularyQuestion } from './types';

export const VOCABULARY_QUESTIONS: VocabularyQuestion[] = [
  {
    id: 'vocab-dummy-1',
    level: 1,
    passage: '민준이는 배가 고파서 주방으로 가 냉장고를 열었어요.',
    targetWord: '주방',
    question: '밑줄 친 말은 어떤 곳인가요?',
    options: [
      { id: 'a', text: '잠을 자는 곳' },
      { id: 'b', text: '음식을 만드는 곳' },
      { id: 'c', text: '운동하는 곳' },
      { id: 'd', text: '책을 빌리는 곳' },
    ],
    answerId: 'b',
  },
  {
    id: 'vocab-dummy-2',
    level: 1,
    passage: '버스가 학교 앞에 도착하자 아이들이 차례로 내렸어요.',
    targetWord: '도착',
    question: '밑줄 친 말은 무슨 뜻인가요?',
    options: [
      { id: 'a', text: '어떤 곳에 다다름' },
      { id: 'b', text: '멀리 떠남' },
      { id: 'c', text: '다시 잠듦' },
      { id: 'd', text: '크게 웃음' },
    ],
    answerId: 'a',
  },
  {
    id: 'vocab-dummy-3',
    level: 2,
    passage: '지수는 발표 전날 밤 잠을 거의 못 잤어요. 아침에 교실에 들어온 지수의 얼굴은 창백했어요.',
    targetWord: '창백',
    question: '밑줄 친 말은 어떤 상태인가요?',
    options: [
      { id: 'a', text: '얼굴이 매우 빨간 상태' },
      { id: 'b', text: '핏기가 없이 하얀 상태' },
      { id: 'c', text: '기쁘고 밝은 상태' },
      { id: 'd', text: '얼굴에 그림이 있는 상태' },
    ],
    answerId: 'b',
  },
  {
    id: 'vocab-dummy-4',
    level: 2,
    passage: '준호는 발표하고 싶었지만 틀릴까 봐 손을 들지 못하고 한참 망설였어요.',
    targetWord: '망설이다',
    question: '밑줄 친 말은 무슨 뜻인가요?',
    options: [
      { id: 'a', text: '바로 결정하지 못하고 머뭇거리다' },
      { id: 'b', text: '아주 크게 뛰다' },
      { id: 'c', text: '물건을 정리하다' },
      { id: 'd', text: '노래를 따라 부르다' },
    ],
    answerId: 'a',
  },
  {
    id: 'vocab-dummy-5',
    level: 3,
    passage:
      '두 모둠이 같은 양의 쓰레기를 주웠어요. 한 모둠은 30분이 걸렸고, 다른 모둠은 역할을 나누어 15분 만에 끝냈어요. 선생님은 두 번째 방법이 더 효율적이라고 하셨어요.',
    targetWord: '효율적',
    question: '밑줄 친 말은 무슨 뜻인가요?',
    options: [
      { id: 'a', text: '시간이나 노력에 비해 결과가 좋은' },
      { id: 'b', text: '결과가 항상 틀린' },
      { id: 'c', text: '위험하고 복잡한' },
      { id: 'd', text: '재미만 있고 쓸모없는' },
    ],
    answerId: 'a',
  },
  {
    id: 'vocab-dummy-6',
    level: 3,
    passage:
      '모둠원들은 놀이공원에 가자는 의견과 박물관에 가자는 의견으로 나뉘었어요. 결국 오전에는 박물관, 오후에는 놀이공원에 가기로 절충했어요.',
    targetWord: '절충',
    question: '밑줄 친 말은 무슨 뜻인가요?',
    options: [
      { id: 'a', text: '서로 다른 의견을 조금씩 조정해 맞춤' },
      { id: 'b', text: '한 사람 의견만 무조건 따름' },
      { id: 'c', text: '아무 의견도 내지 않음' },
      { id: 'd', text: '약속을 모두 취소함' },
    ],
    answerId: 'a',
  },
];

