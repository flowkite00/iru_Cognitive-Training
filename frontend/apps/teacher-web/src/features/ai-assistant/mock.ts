import type { AssistantQueryRequest, AssistantQueryResponse } from './types';

export function createMockAssistantResponse(
  request: AssistantQueryRequest,
): AssistantQueryResponse {
  return {
    answer:
      `${request.childName || '샘플 아동'}의 최근 mock 데이터 기준으로는 언어 이해가 강점이고, ` +
      '문제 해결 영역에서는 빠르게 고른 오답이 있어 다음 회차에서 난이도를 살짝 낮춰 정확도를 먼저 확인하는 것이 좋습니다.',
    contextType: request.contextType ?? 'RECENT_SUMMARY',
    evidence: [
      {
        label: 'overall accuracy',
        measuredAt: '2026-05-11T10:30:00',
        trainingSessionId: 431,
        value: '76.4%',
      },
      {
        label: 'language accuracy',
        measuredAt: '2026-05-11T10:30:00',
        trainingSessionId: 431,
        value: '83.3%',
      },
      {
        label: 'attention quality',
        measuredAt: '2026-05-11T10:30:00',
        trainingSessionId: 431,
        value: 'reliable (84)',
      },
    ],
    fromDate: request.fromDate ?? null,
    sessions: [
      {
        childId: request.childId,
        childName: request.childName,
        measuredAt: '2026-05-11T10:30:00',
        status: 'COMPLETED',
        trainingSessionId: 431,
      },
    ],
    source: 'mock',
    toDate: request.toDate ?? null,
  };
}
