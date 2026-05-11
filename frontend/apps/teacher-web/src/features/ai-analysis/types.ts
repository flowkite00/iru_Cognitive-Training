export type ApiSuccessResponse<T> = {
  data: T;
  meta?: {
    requestId?: string;
  };
  success: true;
};

export type ApiErrorResponse = {
  error?: {
    code?: string;
    message?: string;
  };
  success: false;
};

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export type AiReportItem = {
  detail: string;
  evidence: string;
  title: string;
};

export type QualityBadge = {
  evidence: string;
  label: string;
  severity: 'low' | 'medium' | 'high' | string;
  type: string;
};

export type AttentionQuality = {
  badges: QualityBadge[];
  interpretation: string;
  qualityLevel: 'reliable' | 'caution' | 'low_confidence' | string;
  qualityScore: number;
  shouldExcludeFromTrend: boolean;
  trainingSessionId: number | null;
};

export type AiSessionReport = {
  cautions: AiReportItem[];
  facts: string[];
  nextSessionSuggestion: AiReportItem[];
  overallSummary: string;
  repeatedMistakes: AiReportItem[];
  strengths: AiReportItem[];
};

export type TrainingRecommendationItem = {
  confidence: 'low' | 'medium' | 'high' | string;
  domainId: number | null;
  domainName: string;
  evidence: string[];
  gameId: number | null;
  gameName: string;
  problemCount: number;
  reason: string;
  recommendedDifficulty: number;
};

export type TrainingRecommendation = {
  childId: number;
  globalReasons: string[];
  recommendations: TrainingRecommendationItem[];
};

export type SessionSummary = {
  childAge: number | null;
  childId: number;
  childName: string | null;
  measuredAt: string | null;
  status: string | null;
  trainingSessionId: number;
};

export type AiAnalysisDashboard = {
  attentionQuality: AttentionQuality;
  childId: number;
  report: AiSessionReport;
  session: SessionSummary | null;
  status: 'ready' | 'not_enough_data' | string;
  trainingRecommendation: TrainingRecommendation;
  trainingSessionId: number | null;
};
