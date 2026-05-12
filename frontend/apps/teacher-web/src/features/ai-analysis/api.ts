import type { AiAnalysisDashboard, ApiResponse } from './types';
import { createMockAiAnalysis } from './mock';

import { useAuthSessionStore } from '@/features/auth/model/store';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(/\/$/, '');
const USE_MOCK_AI = import.meta.env.VITE_USE_MOCK_AI !== 'false';

export class ApiRequestError extends Error {
  code: string | null;
  status: number;

  constructor(
    message: string,
    code: string | null,
    status: number,
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.code = code;
    this.status = status;
  }
}

export async function getLatestAiAnalysis(childId: number): Promise<AiAnalysisDashboard> {
  try {
    return await getJson<AiAnalysisDashboard>(`/counselor/children/${childId}/ai-analysis/latest`);
  } catch (error) {
    if (USE_MOCK_AI) {
      return createMockAiAnalysis(childId);
    }

    throw error;
  }
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: requestHeaders(),
  });
  const responseText = await response.text().catch(() => '');
  const payload = parseApiResponse<T>(responseText);

  if (!response.ok || !payload || payload.success === false) {
    const errorCode = payload && payload.success === false ? payload.error?.code ?? null : null;
    const errorMessage =
      payload && payload.success === false ? payload.error?.message || payload.error?.code : null;

    throw new ApiRequestError(
      errorMessage || `API request failed: ${response.status}`,
      errorCode,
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

function parseApiResponse<T>(responseText: string): ApiResponse<T> | null {
  if (!responseText) {
    return null;
  }

  try {
    return JSON.parse(responseText) as ApiResponse<T>;
  } catch {
    return null;
  }
}
