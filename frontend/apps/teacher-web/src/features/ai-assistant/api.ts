import type {
  ApiResponse,
  AssistantChatMessage,
  AssistantChatMessagesResponse,
  AssistantEvidence,
  AssistantQueryRequest,
  AssistantQueryResponse,
  AssistantSession,
} from './types';
import { createMockAssistantResponse } from './mock';

import { useAuthSessionStore } from '@/features/auth/model/store';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(/\/$/, '');
const USE_MOCK_AI = import.meta.env.VITE_USE_MOCK_AI === 'true';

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

type AssistantStreamHandlers = {
  onDelta?: (delta: string, accumulatedAnswer: string) => void;
  onFallbackStart?: () => void;
  onFinal?: (response: AssistantQueryResponse) => void;
};

type AssistantQueryBody = Omit<AssistantQueryRequest, 'childId' | 'childName'>;

export async function askAiAssistant(
  request: AssistantQueryRequest,
): Promise<AssistantQueryResponse> {
  try {
    const response = await fetch(`${API_BASE_URL}${assistantQueryPath(request.childId)}`, {
      body: JSON.stringify(toAssistantQueryBody(request)),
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

export async function askAiAssistantStream(
  request: AssistantQueryRequest,
  handlers: AssistantStreamHandlers = {},
): Promise<AssistantQueryResponse> {
  if (USE_MOCK_AI) {
    const mockResponse = await createMockAssistantResponse(request);
    await emitMockStream(mockResponse.answer, handlers.onDelta);
    handlers.onFinal?.(mockResponse);
    return mockResponse;
  }

  try {
    const response = await fetch(`${API_BASE_URL}${assistantQueryPath(request.childId)}/stream`, {
      body: JSON.stringify(toAssistantQueryBody(request)),
      headers: {
        ...requestHeaders(),
        Accept: 'text/event-stream',
      },
      method: 'POST',
    });

    if (!response.ok || !response.body) {
      return askAiAssistantFallback(request, handlers);
    }

    const contentType = response.headers.get('content-type') ?? '';

    if (!contentType.includes('text/event-stream') && !contentType.includes('application/x-ndjson')) {
      const responseText = await response.text().catch(() => '');

      if (looksLikeSseStream(responseText)) {
        return readAssistantStreamText(responseText, handlers);
      }

      const payload = parseJson(responseText);
      const normalizedResponse = normalizeAssistantResponse(
        isApiSuccessResponse<unknown>(payload) ? payload.data : payload,
      );

      await emitTextStream(normalizedResponse.answer, handlers.onDelta);
      handlers.onFinal?.(normalizedResponse);
      return normalizedResponse;
    }

    return readAssistantStream(response.body, handlers);
  } catch (error) {
    if (error instanceof AssistantApiError) {
      throw error;
    }

    return askAiAssistantFallback(request, handlers);
  }
}

export async function getAssistantMessages(
  childId: number,
): Promise<AssistantChatMessagesResponse> {
  const response = await fetch(
    `${API_BASE_URL}/counselor/children/${encodeURIComponent(String(childId))}/assistant/messages`,
    {
      headers: requestHeaders(),
      method: 'GET',
    },
  );
  const responseText = await response.text().catch(() => '');
  const payload = parseJson(responseText);

  if (!response.ok) {
    const apiError = readApiError(payload);

    throw new AssistantApiError(
      apiError.message || `AI assistant messages request failed: ${response.status}`,
      apiError.code,
      response.status,
    );
  }

  if (isApiErrorResponse(payload)) {
    throw new AssistantApiError(
      payload.error?.message || payload.error?.code || 'AI assistant messages request failed.',
      payload.error?.code ?? null,
      response.status,
    );
  }

  const data = isApiSuccessResponse<unknown>(payload) ? payload.data : payload;

  return normalizeAssistantMessagesResponse(data);
}

async function askAiAssistantFallback(
  request: AssistantQueryRequest,
  handlers: AssistantStreamHandlers,
) {
  handlers.onFallbackStart?.();
  const response = await askAiAssistant(request);

  await emitTextStream(response.answer, handlers.onDelta);
  handlers.onFinal?.(response);

  return response;
}

function assistantQueryPath(childId: number) {
  return `/counselor/children/${encodeURIComponent(String(childId))}/assistant/query`;
}

function toAssistantQueryBody(request: AssistantQueryRequest): AssistantQueryBody {
  const { childId: _childId, childName: _childName, ...body } = request;

  return body;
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

async function readAssistantStream(
  stream: ReadableStream<Uint8Array>,
  handlers: AssistantStreamHandlers,
): Promise<AssistantQueryResponse> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulatedAnswer = '';
  let finalResponse: AssistantQueryResponse | null = null;

  while (true) {
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });

    const normalizedBuffer = buffer.replace(/\r\n/g, '\n');
    const parts = normalizedBuffer.split('\n\n');
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      const messages = parseStreamMessage(part);

      for (const message of messages) {
        if (message === '[DONE]') {
          continue;
        }

        const parsedMessage = parseJson(message);

        if (isRecord(parsedMessage)) {
          const delta =
            readAssistantText(parsedMessage.delta) ??
            readAssistantText(parsedMessage.token) ??
            readAssistantText(parsedMessage.content) ??
            readOpenAiDelta(parsedMessage);

          if (delta) {
            accumulatedAnswer += delta;
            handlers.onDelta?.(delta, accumulatedAnswer);
          }

          if (parsedMessage.done === true || parsedMessage.type === 'final') {
            finalResponse = normalizeAssistantResponse(parsedMessage.response ?? parsedMessage.data ?? parsedMessage);
            handlers.onFinal?.(finalResponse);
          }
        } else if (typeof parsedMessage === 'string' && parsedMessage.trim()) {
          accumulatedAnswer += parsedMessage;
          handlers.onDelta?.(parsedMessage, accumulatedAnswer);
        }
      }
    }
  }

  const remainder = buffer.trim();

  if (remainder) {
    const messages = parseStreamMessage(remainder);

    for (const message of messages) {
      const parsedMessage = parseJson(message);

      if (isRecord(parsedMessage)) {
        const delta =
          readAssistantText(parsedMessage.delta) ??
          readAssistantText(parsedMessage.token) ??
          readAssistantText(parsedMessage.content) ??
          readOpenAiDelta(parsedMessage);

        if (delta) {
          accumulatedAnswer += delta;
          handlers.onDelta?.(delta, accumulatedAnswer);
        }

        if (parsedMessage.done === true || parsedMessage.type === 'final') {
          finalResponse = normalizeAssistantResponse(parsedMessage.response ?? parsedMessage.data ?? parsedMessage);
          handlers.onFinal?.(finalResponse);
        }
      } else if (typeof parsedMessage === 'string' && parsedMessage.trim() && parsedMessage !== '[DONE]') {
        accumulatedAnswer += parsedMessage;
        handlers.onDelta?.(parsedMessage, accumulatedAnswer);
      }
    }
  }

  if (!finalResponse) {
    throw new Error('AI assistant stream ended before the final response.');
  }

  const response = finalResponse;

  handlers.onFinal?.(response);

  return response;
}

function readAssistantStreamText(
  responseText: string,
  handlers: AssistantStreamHandlers,
): AssistantQueryResponse {
  return readAssistantStreamMessages(parseSseMessages(responseText), handlers);
}

function readAssistantStreamMessages(
  messages: string[],
  handlers: AssistantStreamHandlers,
): AssistantQueryResponse {
  let accumulatedAnswer = '';
  let finalResponse: AssistantQueryResponse | null = null;

  for (const message of messages) {
    if (message === '[DONE]') {
      continue;
    }

    const parsedMessage = parseJson(message);

    if (isRecord(parsedMessage)) {
      const delta =
        readAssistantText(parsedMessage.delta) ??
        readAssistantText(parsedMessage.token) ??
        readAssistantText(parsedMessage.content) ??
        readOpenAiDelta(parsedMessage);

      if (delta) {
        accumulatedAnswer += delta;
        handlers.onDelta?.(delta, accumulatedAnswer);
      }

      if (parsedMessage.done === true || parsedMessage.type === 'final') {
        finalResponse = normalizeAssistantResponse(parsedMessage.response ?? parsedMessage.data ?? parsedMessage);
        handlers.onFinal?.(finalResponse);
      }
    } else if (typeof parsedMessage === 'string' && parsedMessage.trim()) {
      accumulatedAnswer += parsedMessage;
      handlers.onDelta?.(parsedMessage, accumulatedAnswer);
    }
  }

  if (!finalResponse) {
    throw new Error('AI assistant stream ended before the final response.');
  }

  const response = finalResponse;

  handlers.onFinal?.(response);
  return response;
}

function parseStreamMessage(part: string) {
  const lines = part
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line && !line.startsWith(':'));
  const dataLines = lines
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trimStart());

  if (dataLines.length) {
    return [dataLines.join('\n').trim()].filter(Boolean);
  }

  return lines.map((line) => line.trim()).filter(Boolean);
}

function parseSseMessages(responseText: string) {
  return responseText
    .replace(/\r\n/g, '\n')
    .split('\n\n')
    .flatMap(parseStreamMessage)
    .filter(Boolean);
}

function looksLikeSseStream(responseText: string) {
  return responseText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .some((line) => line.startsWith('data:'));
}

function readOpenAiDelta(payload: Record<string, unknown>) {
  const choices = payload.choices;

  if (!Array.isArray(choices)) {
    return null;
  }

  const firstChoice = choices[0];

  if (!isRecord(firstChoice)) {
    return null;
  }

  const delta = firstChoice.delta;

  if (isRecord(delta)) {
    return readAssistantText(delta.content);
  }

  const message = firstChoice.message;

  if (isRecord(message)) {
    return readAssistantText(message.content);
  }

  return null;
}

async function emitMockStream(
  answer: string,
  onDelta?: (delta: string, accumulatedAnswer: string) => void,
) {
  await emitTextStream(answer, onDelta);
}

async function emitTextStream(
  answer: string,
  onDelta?: (delta: string, accumulatedAnswer: string) => void,
) {
  if (!onDelta) {
    return;
  }

  let accumulatedAnswer = '';

  for (const delta of chunkText(answer)) {
    accumulatedAnswer += delta;
    onDelta(delta, accumulatedAnswer);
    await new Promise((resolve) => window.setTimeout(resolve, 24));
  }
}

function chunkText(value: string) {
  const chunks: string[] = [];

  for (let index = 0; index < value.length; index += 4) {
    chunks.push(value.slice(index, index + 4));
  }

  return chunks;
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

function normalizeAssistantMessagesResponse(payload: unknown): AssistantChatMessagesResponse {
  if (!isRecord(payload)) {
    return {
      childId: 0,
      messages: [],
    };
  }

  return {
    childId: readNumber(payload.childId) ?? 0,
    messages: readAssistantMessages(payload.messages),
  };
}

function readAssistantMessages(value: unknown): AssistantChatMessage[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item): AssistantChatMessage | null => {
      if (!isRecord(item)) {
        return null;
      }

      const role = readString(item.role);
      const content = readString(item.content);

      if ((role !== 'user' && role !== 'assistant') || !content) {
        return null;
      }

      return {
        content,
        createdAt: readString(item.createdAt),
        evidence: readEvidence(item.evidence),
        role,
        source: readString(item.source),
      };
    })
    .filter((item): item is AssistantChatMessage => item !== null);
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
