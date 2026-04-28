const API_CONTEXT_PATH = '/api/v1';

export function normalizeStudentApiBaseUrl(value?: string | null) {
  const base = value?.trim().replace(/\/+$/, '') ?? '';

  if (base.length === 0) {
    return '';
  }

  return base.endsWith(API_CONTEXT_PATH) ? base : `${base}${API_CONTEXT_PATH}`;
}

export const DEFAULT_STUDENT_API_BASE_URL = normalizeStudentApiBaseUrl(
  process.env.EXPO_PUBLIC_API_BASE_URL,
);
