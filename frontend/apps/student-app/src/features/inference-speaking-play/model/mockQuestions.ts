import type { InferenceQuestion } from './types';

export const INFERENCE_QUESTIONS: InferenceQuestion[] = [
  {
    id: 'inference-dummy-1',
    level: 1,
    passage: '지수의 배에서 꼬르륵 소리가 났어요. 지수는 주방으로 달려갔어요.',
    question: '지수는 왜 주방으로 갔을까요?',
    options: [
      { id: 'a', text: '배가 고파서' },
      { id: 'b', text: '잠을 자려고' },
      { id: 'c', text: '양치하려고' },
      { id: 'd', text: '공을 찾으려고' },
    ],
    answerId: 'a',
  },
  {
    id: 'inference-dummy-2',
    level: 1,
    passage: '하늘에서 비가 떨어지기 시작했어요. 수아는 가방에서 우산을 꺼냈어요.',
    question: '수아는 왜 우산을 꺼냈을까요?',
    options: [
      { id: 'a', text: '비를 맞지 않으려고' },
      { id: 'b', text: '음식을 먹으려고' },
      { id: 'c', text: '친구를 놀리려고' },
      { id: 'd', text: '그림자를 보려고' },
    ],
    answerId: 'a',
  },
  {
    id: 'inference-dummy-3',
    level: 2,
    passage:
      '수진이는 우산을 챙기지 못했어요. 갑자기 소나기가 쏟아졌어요. 수진이는 나무 아래에서 한참 기다렸어요.',
    question: '수진이의 옷은 어떻게 되었을까요?',
    options: [
      { id: 'a', text: '조금 젖었을 것이다' },
      { id: 'b', text: '새 옷으로 바뀌었을 것이다' },
      { id: 'c', text: '전혀 젖지 않았을 것이다' },
      { id: 'd', text: '색이 모두 사라졌을 것이다' },
    ],
    answerId: 'a',
  },
  {
    id: 'inference-dummy-4',
    level: 2,
    passage:
      '민재는 숙제를 집 책상 위에 두고 왔어요. 학교에 와서 가방을 열어 보니 숙제가 없었어요. 민재는 선생님께 조용히 다가갔어요.',
    question: '민재는 선생님께 무엇을 말하려고 할까요?',
    options: [
      { id: 'a', text: '숙제를 집에 두고 왔다고 말하려고' },
      { id: 'b', text: '점심을 더 달라고 하려고' },
      { id: 'c', text: '운동장에 가고 싶다고 하려고' },
      { id: 'd', text: '책상이 예쁘다고 말하려고' },
    ],
    answerId: 'a',
  },
  {
    id: 'inference-dummy-5',
    level: 3,
    passage:
      '나뭇잎이 노랗고 빨갛게 물들었어요. 다람쥐들이 도토리를 모으고 있었어요. 아침 바람이 전보다 차가워졌어요. 사람들은 얇은 겉옷을 입기 시작했어요.',
    question: '지금은 어떤 계절일 가능성이 가장 높을까요?',
    options: [
      { id: 'a', text: '가을' },
      { id: 'b', text: '여름' },
      { id: 'c', text: '봄' },
      { id: 'd', text: '한겨울' },
    ],
    answerId: 'a',
  },
  {
    id: 'inference-dummy-6',
    level: 3,
    passage:
      '두 모둠은 같은 퍼즐을 맞췄어요. A모둠은 아무 순서 없이 조각을 골라 시간이 오래 걸렸어요. B모둠은 가장자리 조각부터 모아 맞춰 더 빨리 끝냈어요.',
    question: 'B모둠이 더 빨리 끝낸 까닭은 무엇일까요?',
    options: [
      { id: 'a', text: '더 효과적인 전략을 사용해서' },
      { id: 'b', text: '퍼즐 조각이 더 적어서' },
      { id: 'c', text: 'A모둠이 도와줘서' },
      { id: 'd', text: '퍼즐 그림이 사라져서' },
    ],
    answerId: 'a',
  },
];

