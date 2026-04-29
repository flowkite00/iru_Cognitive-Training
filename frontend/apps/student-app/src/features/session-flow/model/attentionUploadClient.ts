import {
  DEFAULT_STUDENT_API_BASE_URL,
  normalizeStudentApiBaseUrl,
} from './apiBaseUrl';
import type { SessionAttentionUploadPayload } from './store';

export type AttentionUploadResult = {
  message: string;
  ok: boolean;
  uploadedSamples: number;
  uploadedAtMs: number;
  uploadedSummaries: number;
  uploadedWindows: number;
};

const API_BASE_URL = normalizeStudentApiBaseUrl(
  process.env.EXPO_PUBLIC_STUDENT_API_BASE_URL ??
  process.env.EXPO_PUBLIC_API_BASE_URL ??
    DEFAULT_STUDENT_API_BASE_URL,
);

export const isAttentionUploadConfigured = (): boolean => API_BASE_URL.length > 0;

export const uploadAttentionSession = async (
  payload: SessionAttentionUploadPayload,
): Promise<AttentionUploadResult> => {
  if (!isAttentionUploadConfigured()) {
    return {
      message: 'attention upload API base URL is empty; kept local only.',
      ok: true,
      uploadedSamples: 0,
      uploadedAtMs: Date.now(),
      uploadedSummaries: 0,
      uploadedWindows: 0,
    };
  }

  const summaries = payload.sessionSummary == null ? [] : [payload.sessionSummary];
  const url = `${API_BASE_URL}/app/training-sessions/${encodeURIComponent(payload.trainingSessionId)}/attention/batch`;
  const requestBody = {
    samples: payload.samples,
    summaries,
    windows: payload.windows,
  };

  logAttentionApiDebug('[student-app attention api] request', {
    method: 'POST',
    requestBody,
    url,
  });

  const response = await fetch(url, {
    body: JSON.stringify(requestBody),
    headers: {
      'Content-Type': 'application/json',
    },
    method: 'POST',
  });
  const uploadedAtMs = Date.now();
  const responseText = await response.text().catch(() => '');

  logAttentionApiDebug('[student-app attention api] response', {
    responseBody: parseJsonOrText(responseText),
    status: response.status,
    url,
  });

  if (!response.ok) {
    return {
      message: `attention upload failed status=${response.status}`,
      ok: false,
      uploadedSamples: 0,
      uploadedAtMs,
      uploadedSummaries: 0,
      uploadedWindows: 0,
    };
  }

  return {
    message: `attention uploaded samples=${payload.samples.length} windows=${payload.windows.length} summaries=${summaries.length}`,
    ok: true,
    uploadedSamples: payload.samples.length,
    uploadedAtMs,
    uploadedSummaries: summaries.length,
    uploadedWindows: payload.windows.length,
  };
};

function logAttentionApiDebug(label: string, payload: object) {
  if (!__DEV__) {
    return;
  }

  console.warn(label, JSON.stringify(payload, null, 2));
}

function parseJsonOrText(text: string) {
  if (!text) {
    return '';
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}
