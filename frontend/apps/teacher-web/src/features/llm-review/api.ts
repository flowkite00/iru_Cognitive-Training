import type {
  ApiResponse,
  PendingReviewPage,
  ReviewResponse,
  SubmitReviewRequest,
} from './types';

import { useAuthSessionStore } from '@/features/auth/model/store';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(/\/$/, '');

export class LlmReviewApiError extends Error {
  code: string | null;
  status: number;

  constructor(message: string, code: string | null, status: number) {
    super(message);
    this.name = 'LlmReviewApiError';
    this.code = code;
    this.status = status;
  }
}

export async function getPendingLlmReviews(page = 0, size = 20): Promise<PendingReviewPage> {
  return getJson<PendingReviewPage>(`/counselor/llm-reviews/pending?page=${page}&size=${size}`);
}

export async function submitLlmReview(
  llmCallId: number,
  request: SubmitReviewRequest,
): Promise<ReviewResponse> {
  return postJson<ReviewResponse>(`/counselor/llm-calls/${llmCallId}/review`, request);
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: requestHeaders(false),
  });

  return readResponse<T>(response);
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    body: JSON.stringify(body),
    headers: requestHeaders(true),
    method: 'POST',
  });

  return readResponse<T>(response);
}

async function readResponse<T>(response: Response): Promise<T> {
  const responseText = await response.text().catch(() => '');
  const payload = parseJson(responseText);

  if (!response.ok) {
    const apiError = readApiError(payload);

    throw new LlmReviewApiError(
      apiError.message || `LLM review request failed: ${response.status}`,
      apiError.code,
      response.status,
    );
  }

  if (isApiErrorResponse(payload)) {
    throw new LlmReviewApiError(
      payload.error?.message || payload.error?.code || 'LLM review request failed.',
      payload.error?.code ?? null,
      response.status,
    );
  }

  return isApiSuccessResponse<T>(payload) ? payload.data : (payload as T);
}

function requestHeaders(hasBody: boolean) {
  const headers: Record<string, string> = {};
  const session = useAuthSessionStore.getState().session;

  if (hasBody) {
    headers['Content-Type'] = 'application/json';
  }

  if (session?.accessToken) {
    headers.Authorization = `${session.tokenType ?? 'Bearer'} ${session.accessToken}`;
  }

  return headers;
}

function parseJson(responseText: string): unknown {
  if (!responseText) {
    return null;
  }

  try {
    return JSON.parse(responseText) as unknown;
  } catch {
    return responseText;
  }
}

function readApiError(payload: unknown) {
  if (!isApiErrorResponse(payload)) {
    return { code: null, message: '' };
  }

  return {
    code: payload.error?.code ?? null,
    message: payload.error?.message ?? '',
  };
}

function isApiSuccessResponse<T>(payload: unknown): payload is Extract<ApiResponse<T>, { success: true }> {
  return isRecord(payload) && payload.success === true && 'data' in payload;
}

function isApiErrorResponse(payload: unknown): payload is Extract<ApiResponse<unknown>, { success: false }> {
  return isRecord(payload) && payload.success === false;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
