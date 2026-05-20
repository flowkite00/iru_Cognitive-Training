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
  childName?: string;
  contextType?:
    | 'RECENT_SUMMARY'
    | 'DATE_SUMMARY'
    | 'WRONG_PROBLEMS'
    | 'PERIOD_TREND'
    | 'GROWTH_COMPARISON'
    | 'LEVEL_RECOMMENDATION';
  date?: string;
  fromDate?: string;
  question: string;
  toDate?: string;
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
  contextType?: string | null;
  evidence: AssistantEvidence[];
  fromDate?: string | null;
  sessions: AssistantSession[];
  source: 'llm' | 'fallback' | string;
  toDate?: string | null;
};

export type AssistantChatMessageRole = 'assistant' | 'user';

export type AssistantChatMessage = {
  content: string;
  createdAt: string | null;
  evidence?: AssistantEvidence[];
  role: AssistantChatMessageRole;
  source?: string | null;
};

export type AssistantChatMessagesResponse = {
  childId: number;
  messages: AssistantChatMessage[];
};
