import type {
  ApiResponse,
  AssistantEvidence,
  AssistantQueryRequest,
  AssistantQueryResponse,
  AssistantSession,
} from './types';
import { createMockAssistantResponse } from './mock';

import { useAuthSessionStore } from '@/features/auth/model/store';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(/\/$/, '');
const USE_MOCK_AI = import.meta.env.VITE_USE_MOCK_AI !== 'false';

export class AssistantApiError extends Error {
  code: string | null;
  status: number;

  constructor(message: string, code: string | null, status: number) {
    super(message);
    this.name = 'AssistantApiError';
    this.code = code;
    this.status = status;
  }
}

export async function askAiAssistant(
  request: AssistantQueryRequest,
): Promise<AssistantQueryResponse> {
  try {
    const response = await fetch(`${API_BASE_URL}/counselor/assistant/query`, {
      body: JSON.stringify(request),
      headers: requestHeaders(),
      method: 'POST',
    });
    const responseText = await response.text().catch(() => '');
    const payload = parseJson(responseText);

    if (!response.ok) {
      const apiError = readApiError(payload);

      throw new AssistantApiError(
        apiError.message || `AI assistant request failed: ${response.status}`,
        apiError.code,
        response.status,
      );
    }

    if (isApiErrorResponse(payload)) {
      throw new AssistantApiError(
        payload.error?.message || payload.error?.code || 'AI assistant request failed.',
        payload.error?.code ?? null,
        response.status,
      );
    }

    const data = isApiSuccessResponse<unknown>(payload) ? payload.data : payload;

    return normalizeAssistantResponse(data);
  } catch (error) {
    if (USE_MOCK_AI) {
      return createMockAssistantResponse(request);
    }

    throw error;
  }
}

function requestHeaders() {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const session = useAuthSessionStore.getState().session;

  if (session?.accessToken) {
    headers.Authorization = `${session.tokenType ?? 'Bearer'} ${session.accessToken}`;
  }

  return headers;
}

function normalizeAssistantResponse(payload: unknown): AssistantQueryResponse {
  if (typeof payload === 'string') {
    const embeddedPayload = parseEmbeddedAssistantPayload(payload);

    if (embeddedPayload) {
      return normalizeAssistantResponse(embeddedPayload);
    }

    return {
      answer: payload,
      contextType: null,
      evidence: [],
      fromDate: null,
      sessions: [],
      source: 'fallback',
      toDate: null,
    };
  }

  if (!isRecord(payload)) {
    return {
      answer: '응답을 받았지만 표시할 답변 형식이 비어 있습니다.',
      contextType: null,
      evidence: [],
      fromDate: null,
      sessions: [],
      source: 'fallback',
      toDate: null,
    };
  }

  return {
    answer:
      readAssistantText(payload.answer) ??
      readAssistantText(payload.content) ??
      readAssistantText(payload.message) ??
      '응답을 받았지만 표시할 답변 형식이 비어 있습니다.',
    contextType: readString(payload.contextType),
    evidence: readEvidence(payload.evidence ?? payload.references ?? payload.sources),
    fromDate: readString(payload.fromDate),
    sessions: readSessions(payload.sessions),
    source: readString(payload.source) ?? 'fallback',
    toDate: readString(payload.toDate),
  };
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

function parseEmbeddedAssistantPayload(value: string): unknown | null {
  const trimmedValue = value.trim();

  if (!trimmedValue.startsWith('{') || !trimmedValue.endsWith('}')) {
    return null;
  }

  const parsed = parseJson(trimmedValue);

  return isRecord(parsed) ? parsed : null;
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

function readString(value: unknown) {
  return typeof value === 'string' && value.trim() ? value : null;
}

function readAssistantText(value: unknown): string | null {
  const text = readString(value);

  if (!text) {
    return null;
  }

  const embeddedPayload = parseEmbeddedAssistantPayload(text);

  if (embeddedPayload && isRecord(embeddedPayload)) {
    return readAssistantText(embeddedPayload.answer) ?? readAssistantText(embeddedPayload.content);
  }

  return text;
}

function readNumber(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function readEvidence(value: unknown): AssistantEvidence[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (typeof item === 'string') {
        return {
          label: item,
          measuredAt: null,
          trainingSessionId: null,
          value: '',
        };
      }

      if (!isRecord(item)) {
        return null;
      }

      const label =
        readString(item.label) ??
        readString(item.title) ??
        readString(item.name) ??
        readString(item.source);

      if (!label) {
        return null;
      }

      return {
        label,
        measuredAt: readString(item.measuredAt),
        trainingSessionId: readNumber(item.trainingSessionId),
        value: readString(item.value) ?? readString(item.detail) ?? '',
      };
    })
    .filter((item): item is AssistantEvidence => item !== null);
}

function readSessions(value: unknown): AssistantSession[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (!isRecord(item)) {
        return null;
      }

      const trainingSessionId = readNumber(item.trainingSessionId);
      const childId = readNumber(item.childId);

      if (trainingSessionId === null || childId === null) {
        return null;
      }

      return {
        childId,
        childName: readString(item.childName),
        measuredAt: readString(item.measuredAt),
        status: readString(item.status),
        trainingSessionId,
      };
    })
    .filter((item): item is AssistantSession => item !== null);
}
