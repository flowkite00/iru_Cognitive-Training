import type { ChildFormValues } from '@/entities/student';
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

type ChildSummaryResponse = {
  age: number | null;
  birthDate: string;
  childId: number;
  createdAt: string;
  gender: string;
  guardianName: string;
  name: string;
  status: string;
};

type ChildDetailResponse = ChildSummaryResponse & {
  counselorId: number;
  guardianPhone: string;
  memo: string;
  primarySerialCode: string;
};

type ChildListResponse = {
  content: ChildSummaryResponse[];
  page: {
    page: number;
    size: number;
    totalElements: number;
    totalPages: number;
  };
};

type TemporarySerialResponse = {
  childId: number;
  createdAt: string;
  expiresAt: string;
  issuedByCounselorId: number;
  revokedAt: string | null;
  status: string;
  tempSerialCode: string;
  tempSerialId: number;
  validDays: number;
};

export class ChildApiError extends Error {
  code: string | null;
  status: number;

  constructor(message: string, code: string | null, status: number) {
    super(message);
    this.name = 'ChildApiError';
    this.code = code;
    this.status = status;
  }
}

export async function getChildren(keyword = '', page = 0, size = 50, status = 'active') {
  const query = new URLSearchParams({
    page: String(page),
    size: String(size),
    status,
  });

  if (keyword.trim()) {
    query.set('keyword', keyword.trim());
  }

  return getJson<ChildListResponse>(`/children?${query.toString()}`);
}

export async function getChild(childId: number) {
  return getJson<ChildDetailResponse>(`/children/${childId}`);
}

export async function createChild(values: ChildFormValues) {
  return postJson<ChildDetailResponse>('/children', toChildRequestBody(values));
}

export async function updateChild(childId: number, values: ChildFormValues) {
  return patchJson<ChildDetailResponse>(`/children/${childId}`, toChildRequestBody(values));
}

export async function deactivateChild(childId: number) {
  return deleteJson<ChildDetailResponse>(`/children/${childId}`);
}

export async function activateChild(childId: number) {
  return patchJson<ChildDetailResponse>(`/children/${childId}/activate`);
}

export async function issueTemporarySerial(childId: number, validDays: number) {
  return postJson<TemporarySerialResponse>(`/children/${childId}/temporary-serial`, {
    validDays,
  });
}

export async function getTemporarySerial(childId: number) {
  return getJson<TemporarySerialResponse | null>(`/children/${childId}/temporary-serial`);
}

export async function deleteTemporarySerial(childId: number) {
  return deleteJson(`/children/${childId}/temporary-serial`);
}

function toChildRequestBody(values: ChildFormValues) {
  return {
    birthDate: values.birthDate.trim(),
    gender: toBackendGender(values.gender),
    guardianName: values.guardianName.trim(),
    guardianPhone: formatGuardianPhone(values.guardianPhone),
    memo: values.memo.trim() || null,
    name: values.name.trim(),
  };
}

function toBackendGender(gender: ChildFormValues['gender']) {
  const rawGender = String(gender).trim();

  if (rawGender === 'FEMALE' || rawGender === '여' || rawGender === 'ì—¬') {
    return 'FEMALE';
  }

  if (rawGender === 'OTHER') {
    return 'OTHER';
  }

  return 'MALE';
}

function formatGuardianPhone(value: string) {
  const digits = value.replace(/\D/g, '');

  if (digits.startsWith('02')) {
    if (digits.length <= 2) {
      return digits;
    }

    if (digits.length <= 5) {
      return `${digits.slice(0, 2)}-${digits.slice(2)}`;
    }

    if (digits.length <= 9) {
      return `${digits.slice(0, 2)}-${digits.slice(2, digits.length - 4)}-${digits.slice(-4)}`;
    }

    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}`;
  }

  if (digits.length <= 3) {
    return digits;
  }

  if (digits.length <= 7) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }

  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}`;
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: requestHeaders(),
  });
  const responseText = await response.text().catch(() => '');
  const payload = parseJson<ApiSuccessResponse<T> | ApiErrorResponse>(responseText);

  if (!response.ok || !payload || payload.success === false) {
    const apiError = payload && payload.success === false ? payload.error : null;

    throw new ChildApiError(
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

    throw new ChildApiError(
      apiError?.message || `API request failed: ${response.status}`,
      apiError?.code ?? null,
      response.status,
    );
  }

  return payload.data;
}

async function patchJson<T>(path: string, body?: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    body: body ? JSON.stringify(body) : undefined,
    headers: body
      ? {
          ...requestHeaders(),
          'Content-Type': 'application/json',
        }
      : requestHeaders(),
    method: 'PATCH',
  });
  const responseText = await response.text().catch(() => '');
  const payload = parseJson<ApiSuccessResponse<T> | ApiErrorResponse>(responseText);

  if (!response.ok || !payload || payload.success === false) {
    const apiError = payload && payload.success === false ? payload.error : null;

    throw new ChildApiError(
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

    throw new ChildApiError(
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
