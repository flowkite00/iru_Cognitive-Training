import type { AiAnalysisDashboard } from './types';

export function createMockAiAnalysis(childId: number): AiAnalysisDashboard {
  return {
    attentionQuality: {
      badges: [
        {
          evidence: 'focused ratio 72%, away ratio 6%',
          label: 'Reliable attention data',
          severity: 'low',
          type: 'attention-quality',
        },
      ],
      interpretation:
        '이번 회차의 얼굴 인식과 집중도 데이터는 안정적으로 수집되어 훈련 해석에 참고할 수 있습니다.',
      qualityLevel: 'reliable',
      qualityScore: 84,
      shouldExcludeFromTrend: false,
      trainingSessionId: 431,
    },
    childId,
    report: {
      cautions: [
        {
          detail:
            '일부 문제에서 반응 시간이 매우 짧았습니다. 정답 여부보다 문제를 끝까지 듣고 고르는 습관을 함께 확인해 주세요.',
          evidence: '200ms 이하 오답 2건',
          title: '빠른 반응 주의',
        },
      ],
      facts: [
        '총 4개 게임, 48문항 수행',
        '전체 정답률 76.4%',
        '평균 집중 비율 72%',
      ],
      nextSessionSuggestion: [
        {
          detail:
            '다음 회차는 언어 추론 난이도를 유지하고, 문제 해결 영역은 한 단계 낮춰 정확도 회복을 먼저 보는 구성이 좋습니다.',
          evidence: '문제 해결 정확도 61.5%, 언어 영역 정확도 83.3%',
          title: '다음 회차 난이도 조정',
        },
      ],
      overallSummary:
        '이번 훈련에서는 언어 영역의 안정적인 수행이 강점으로 보였고, 문제 해결 영역에서는 정확도와 반응 안정성을 함께 살펴볼 필요가 있습니다.',
      repeatedMistakes: [
        {
          detail:
            '도형 규칙을 끝까지 비교하기 전에 선택하는 패턴이 일부 관찰되었습니다.',
          evidence: 'Raven matrix 오답 4건 중 빠른 선택 2건',
          title: '규칙 비교 전 선택',
        },
      ],
      strengths: [
        {
          detail:
            '어휘 맥락 문제에서 보기의 의미 차이를 비교하는 능력이 비교적 안정적으로 나타났습니다.',
          evidence: '어휘 맥락 정답률 83.3%',
          title: '언어 이해 강점',
        },
      ],
    },
    session: {
      childAge: 8,
      childId,
      childName: '샘플 아동',
      measuredAt: '2026-05-11T10:30:00',
      status: 'COMPLETED',
      trainingSessionId: 431,
    },
    status: 'ready',
    trainingRecommendation: {
      childId,
      globalReasons: [
        '정확도가 낮은 영역은 난이도를 낮추고 성공 경험을 먼저 확보합니다.',
        '집중도 데이터는 해석에 사용할 수 있는 수준입니다.',
      ],
      recommendations: [
        {
          confidence: 'high',
          domainId: 1,
          domainName: '문제 해결',
          evidence: ['정답률 61.5%', '빠른 오답 2건'],
          gameId: 3,
          gameName: 'Raven Matrix',
          problemCount: 12,
          reason: '규칙 비교 전 선택하는 패턴이 보여 난이도 조정이 필요합니다.',
          recommendedDifficulty: 1,
        },
        {
          confidence: 'medium',
          domainId: 2,
          domainName: '언어',
          evidence: ['정답률 83.3%', '평균 반응 시간 안정'],
          gameId: 7,
          gameName: '어휘 맥락',
          problemCount: 12,
          reason: '현재 난이도에서 안정적인 수행이 보여 같은 수준을 유지합니다.',
          recommendedDifficulty: 2,
        },
      ],
    },
    trainingSessionId: 431,
  };
}
