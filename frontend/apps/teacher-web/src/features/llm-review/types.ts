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

export type ReviewStatus = 'APPROVED' | 'EDITED' | 'REJECTED';

export type PendingReviewItem = {
  childId: number | null;
  completedAt: string | null;
  createdAt: string | null;
  inputSnapshot: unknown;
  llmCallId: number;
  modelName: string | null;
  modelProvider: string | null;
  output: unknown;
  promptVersion: string | null;
  request: unknown;
  source: string | null;
  status: string | null;
  targetId: number | null;
  targetType: string | null;
  trainingSessionId: number | null;
  useCase: string | null;
};

export type PendingReviewPage = {
  page: {
    page: number;
    size: number;
    totalElements: number;
    totalPages: number;
  };
  content: PendingReviewItem[];
};

export type SubmitReviewRequest = {
  factualityScore: number;
  isTrainingApproved: boolean;
  qualityScore: number;
  reviewedOutput: unknown;
  reviewerNote: string;
  reviewStatus: ReviewStatus;
  safetyScore: number;
};

export type ReviewResponse = SubmitReviewRequest & {
  createdAt: string | null;
  llmCallId: number;
  originalOutput: unknown;
  reviewId: number;
  reviewedAt: string | null;
  reviewerCounselorId: number | null;
};
