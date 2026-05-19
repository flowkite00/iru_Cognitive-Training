import { useAuthSessionStore } from '@/features/auth/model/store';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(/\/$/, '');

type ApiSuccessResponse<T> = {
  data: T;
  success: true;
};

type ApiErrorResponse = {
  error?: {
    code?: string;
    message?: string;
  };
  success: false;
};

export type DashboardResponse = {
  childId: number;
  childName: string;
  latestPentagon: {
    attentionScore: number | null;
    focusScore: number | null;
    languageScore: number | null;
    measuredAt: string | null;
    memoryScore: number | null;
    problemSolvingScore: number | null;
  };
};

export type TrainingSessionCalendarResponse = {
  childId: number;
  month: number;
  sessions: TrainingSessionCalendarItem[];
  year: number;
};

export type TrainingSessionCalendarItem = {
  assignmentStatus: string | null;
  calendarStatus:
    | 'CENTER_ASSIGNED'
    | 'CENTER_COMPLETED'
    | 'CENTER_PROGRESSING'
    | 'HOME_ASSIGNED'
    | 'HOME_COMPLETED'
    | 'HOME_PROGRESSING'
    | string;
  createdAt: string | null;
  dueAt: string | null;
  endedAt: string | null;
  executionMode: string | null;
  sessionStatus: string | null;
  startedAt: string | null;
  trainingAssignmentId: number | null;
  trainingSessionId: number | null;
};

export type TrainingSessionHistoryResponse = {
  content: TrainingSessionHistoryItem[];
  page: {
    page: number;
    size: number;
    totalElements: number;
    totalPages: number;
  };
};

export type TrainingSessionHistoryItem = {
  assignmentItems: TrainingSessionHistoryAssignmentItem[];
  assignmentStatus: string | null;
  calendarStatus: string;
  createdAt: string | null;
  dueAt: string | null;
  endedAt: string | null;
  executionMode: string | null;
  sessionStatus: string | null;
  startedAt: string | null;
  trainingAssignmentId: number | null;
  trainingSessionId: number | null;
};

export type TrainingSessionHistoryAssignmentItem = {
  assignmentItemId: number;
  difficultyLevelSnapshot: number | null;
  domainId: number | string;
  gameId: number | string;
  gameName: string;
};

export type DomainGameStatisticsResponse = {
  childId: number;
  difficultyBoundaries: DomainGameDifficultyBoundary[];
  domainId: number;
  gameId: number | null;
  gameName: string | null;
  games: DomainGame[];
  rounds: DomainGameStatisticsRound[];
  summary: DomainGameStatisticsSummary;
};

export type DomainGame = {
  domainId: number;
  gameCode: string;
  gameId: number;
  gameName: string;
};

export type DomainGameStatisticsSummary = {
  averageAccuracyPercent: number | null;
  averageFocusScore: number | null;
  averageReactionMs: number | null;
  awayCount: number | null;
  cumulativeRoundCount: number | null;
  fast200MsCount: number | null;
  focusLapseCount: number | null;
  latestAccuracyPercent: number | null;
  latestAvgFocusScore: number | null;
  latestAvgReactionMs: number | null;
};

export type DomainGameDifficultyBoundary = {
  difficultyLevel: number | null;
  label: string | null;
  startedAt: string | null;
  startedRoundNo: number | null;
  startedTrainingSessionId: number | null;
};

export type DomainGameStatisticsRound = {
  accuracyPercent: number | null;
  avgFocusScore: number | null;
  avgReactionMs: number | null;
  awayCount: number | null;
  difficultyLabel: string | null;
  fast200MsCount: number | null;
  focusLapseCount: number | null;
  measuredAt: string | null;
  roundNo: number;
  sessionGameId: number | null;
  trainingSessionId: number;
};

export type TrainingSessionProblemGraphResponse = {
  domainId: number;
  endedAt: string | null;
  gameId: number | null;
  games: TrainingSessionProblemGraphGame[];
  mode: number;
  startedAt: string | null;
  trainingSessionId: number;
};

export type TrainingSessionProblemGraphGame = {
  domainId: number;
  gameId: number;
  gameName: string;
  points: TrainingSessionProblemGraphPoint[];
  sessionGameId: number;
};

export type TrainingSessionProblemGraphPoint = {
  durationMs: number | null;
  isCorrect?: boolean | null;
  orderNo: number | null;
  overlapWindowCount: number | null;
  problemId: number | null;
  problemResultId: number;
  presentedPayload?: unknown;
  resultPayload?: unknown;
  score: number | null;
  startedAt: string | null;
  submittedAt: string | null;
};

export type TrainingSessionProblemResultsResponse = {
  endedAt: string | null;
  rows: TrainingSessionProblemResultRow[];
  startedAt: string | null;
  trainingSessionId: number;
};

export type TrainingSessionProblemResultMetrics = {
  elapsedTimeMs?: number;
  initialRtMs?: number;
  invalidMoveCount?: number;
  isSuccess?: boolean;
  minMoves?: number;
  totalMoves?: number;
};

export type TrainingSessionProblemResultAsset = {
  assetId: number | null;
  assetRole?: string | null;
  assetType?: string | null;
  assetUrl: string;
  bucketName?: string | null;
  choiceAssetId?: number | null;
  choiceId?: number | null;
  choiceNo?: number | null;
  objectKey?: string | null;
  problemAssetId?: number | null;
};

export type TrainingSessionProblemResultRow = {
  attentionScore: string;
  choiceAssets: TrainingSessionProblemResultAsset[];
  choicesText: string;
  correctAnswer: string;
  domainId: number | null;
  gameName: string;
  metrics: TrainingSessionProblemResultMetrics;
  orderNo: number | null;
  problemAssets: TrainingSessionProblemResultAsset[];
  problemText: string;
  reactionMs: string;
  result: string;
  selectedAnswer: string;
};

export type CreateTrainingAssignmentRequest = {
  dueDate: string;
  executionMode: 'CENTER' | 'HOME';
  items: CreateTrainingAssignmentItem[];
};

export type CreateTrainingAssignmentItem = {
  difficultyLevelSnapshot: number;
  domainId: number;
  gameId: number;
};

export type TrainingAssignmentDetailResponse = {
  childId: number;
  counselorId: number;
  createdAt: string;
  dueAt: string;
  executionMode: string;
  items: TrainingAssignmentItemResponse[];
  status: string;
  trainingAssignmentId: number;
};

export type TrainingAssignmentListResponse = {
  content: TrainingAssignmentSummaryResponse[];
  page: {
    page: number;
    size: number;
    totalElements: number;
    totalPages: number;
  };
};

export type TrainingAssignmentSummaryResponse = {
  childId: number;
  counselorId: number;
  createdAt: string;
  dueAt: string;
  executionMode: string;
  itemCount: number | null;
  status: string;
  trainingAssignmentId: number;
};

export type TrainingAssignmentItemResponse = {
  assignmentItemId: number;
  createdAt: string;
  difficultyLevelSnapshot: number | null;
  domainId: number;
  gameId: number;
  generatedPayload: unknown;
  problemCountSnapshot: number | null;
  timeLimitSecondsOverride: number | null;
};

export type DeleteTrainingAssignmentResponse = {
  deleted: boolean;
  trainingAssignmentId: number;
};

export type ChildGameStagesResponse = {
  childId: number;
  domains: DomainGameStageResponse[];
};

export type DomainGameStageResponse = {
  domainId: number;
  domainName: string;
  games: GameStageResponse[];
};

export type GameStageResponse = {
  difficultyLevel: number | null;
  gameId: number;
  gameName: string;
  maxDifficultyLevel: number | null;
};

export class DashboardApiError extends Error {
  code: string | null;
  status: number;

  constructor(message: string, code: string | null, status: number) {
    super(message);
    this.name = 'DashboardApiError';
    this.code = code;
    this.status = status;
  }
}

export async function getChildDashboard(childId: number) {
  return getJson<DashboardResponse>(`/counselor/children/${childId}/dashboard`);
}

export async function getChildGameStages(childId: number) {
  return getJson<ChildGameStagesResponse>(`/counselor/children/${childId}/game-stages`);
}

export async function getTrainingSessionCalendar(childId: number, year: number, month: number) {
  return getJson<TrainingSessionCalendarResponse>(
    `/counselor/children/${childId}/training-sessions/calendar?year=${year}&month=${month}`,
  );
}

export async function getTrainingSessionHistory(childId: number, page = 0, size = 50) {
  return getJson<TrainingSessionHistoryResponse>(
    `/counselor/children/${childId}/training-sessions?page=${page}&size=${size}`,
  );
}

export async function getDomainGameStatistics(
  childId: number,
  domainId: number,
  gameId?: number,
) {
  const query = new URLSearchParams();

  if (gameId !== undefined) {
    query.set('gameId', String(gameId));
  }

  const queryString = query.toString();

  return getJson<DomainGameStatisticsResponse>(
    `/counselor/children/${childId}/domains/${domainId}/game-statistics${
      queryString ? `?${queryString}` : ''
    }`,
  );
}

export async function getTrainingSessionProblemGraph(
  sessionId: number,
  domainId?: number,
  gameId?: number,
  mode?: number,
) {
  const query = new URLSearchParams();

  if (domainId !== undefined) {
    query.set('domainId', String(domainId));
  }

  if (gameId !== undefined) {
    query.set('gameId', String(gameId));
  }

  if (mode !== undefined) {
    query.set('mode', String(mode));
  }

  const queryString = query.toString();

  return getJson<TrainingSessionProblemGraphResponse>(
    `/counselor/training-sessions/${sessionId}/problem-graph${
      queryString ? `?${queryString}` : ''
    }`,
  );
}

export async function getTrainingSessionProblemResults(
  sessionId: number,
  domainId?: number,
  gameId?: number,
) {
  const query = new URLSearchParams();

  if (domainId !== undefined) {
    query.set('domainId', String(domainId));
  }

  if (gameId !== undefined) {
    query.set('gameId', String(gameId));
  }

  const queryString = query.toString();

  return getJson<TrainingSessionProblemResultsResponse>(
    `/counselor/training-sessions/${sessionId}/problem-results${
      queryString ? `?${queryString}` : ''
    }`,
  );
}

export async function createTrainingAssignment(
  childId: number,
  request: CreateTrainingAssignmentRequest,
) {
  return postJson<TrainingAssignmentDetailResponse>(
    `/counselor/children/${childId}/training-assignments`,
    request,
  );
}

export async function getTrainingAssignments(
  childId: number,
  options: {
    date?: string;
    executionMode?: 'CENTER' | 'HOME';
    page?: number;
    size?: number;
  } = {},
) {
  const query = new URLSearchParams({
    page: String(options.page ?? 0),
    size: String(options.size ?? 10),
  });

  if (options.date) {
    query.set('date', options.date);
  }

  if (options.executionMode) {
    query.set('executionMode', options.executionMode);
  }

  return getJson<TrainingAssignmentListResponse>(
    `/counselor/children/${childId}/training-assignments?${query.toString()}`,
  );
}

export async function getTrainingAssignment(assignmentId: number) {
  return getJson<TrainingAssignmentDetailResponse>(
    `/counselor/training-assignments/${assignmentId}`,
  );
}

export async function deleteTrainingAssignment(assignmentId: number) {
  return deleteJson<DeleteTrainingAssignmentResponse>(
    `/counselor/training-assignments/${assignmentId}`,
  );
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: requestHeaders(),
  });
  const responseText = await response.text().catch(() => '');
  const payload = parseJson<ApiSuccessResponse<T> | ApiErrorResponse>(responseText);

  if (!response.ok || !payload || payload.success === false) {
    const apiError = payload && payload.success === false ? payload.error : null;

    throw new DashboardApiError(
      apiError?.message || `API request failed: ${response.status}`,
      apiError?.code ?? null,
      response.status,
    );
  }

  return payload.data;
}

async function deleteJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: requestHeaders(),
    method: 'DELETE',
  });
  const responseText = await response.text().catch(() => '');
  const payload = parseJson<ApiSuccessResponse<T> | ApiErrorResponse>(responseText);

  if (!response.ok || !payload || payload.success === false) {
    const apiError = payload && payload.success === false ? payload.error : null;

    throw new DashboardApiError(
      apiError?.message || `API request failed: ${response.status}`,
      apiError?.code ?? null,
      response.status,
    );
  }

  return payload.data;
}

async function postJson<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    body: JSON.stringify(body),
    headers: {
      ...requestHeaders(),
      'Content-Type': 'application/json',
    },
    method: 'POST',
  });
  const responseText = await response.text().catch(() => '');
  const payload = parseJson<ApiSuccessResponse<T> | ApiErrorResponse>(responseText);

  if (!response.ok || !payload || payload.success === false) {
    const apiError = payload && payload.success === false ? payload.error : null;

    throw new DashboardApiError(
      apiError?.message || `API request failed: ${response.status}`,
      apiError?.code ?? null,
      response.status,
    );
  }

  return payload.data;
}

function requestHeaders() {
  const session = useAuthSessionStore.getState().session;

  if (!session?.accessToken) {
    return undefined;
  }

  return {
    Authorization: `${session.tokenType ?? 'Bearer'} ${session.accessToken}`,
  };
}

function parseJson<T>(responseText: string): T | null {
  if (!responseText) {
    return null;
  }

  try {
    return JSON.parse(responseText) as T;
  } catch {
    return null;
  }
}
