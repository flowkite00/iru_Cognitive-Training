export type ApiResponse<T> =
  | {
      data: T;
      meta?: {
        requestId?: string;
      };
      success: true;
    }
  | {
      error?: {
        code?: string;
        details?: unknown[];
        message?: string;
      };
      meta?: {
        requestId?: string;
      };
      success: false;
    };

export type AssistantQueryRequest = {
  childId: number;
  childName: string;
  date?: string;
  question: string;
};

export type AssistantEvidence = {
  label: string;
  measuredAt: string | null;
  trainingSessionId: number | null;
  value: string;
};

export type AssistantSession = {
  childId: number;
  childName: string | null;
  measuredAt: string | null;
  status: string | null;
  trainingSessionId: number;
};

export type AssistantQueryResponse = {
  answer: string;
  evidence: AssistantEvidence[];
  sessions: AssistantSession[];
  source: 'llm' | 'fallback' | string;
};
