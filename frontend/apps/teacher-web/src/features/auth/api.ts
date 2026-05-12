import type {
  AuthErrorCode,
  AuthSession,
  LoginRequest,
  SignupRequest,
} from './types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(/\/$/, '');

type ApiErrorResponse = {
  error?: {
    code?: string;
    details?: unknown[];
    message?: string;
  };
  success?: false;
};

type ApiSuccessResponse<T> = {
  data: T;
  meta?: unknown;
  success: true;
};

type BackendCounselor = {
  counselorId: number;
  createdAt?: string;
  email: string;
};

type BackendLoginResponse = {
  accessToken: string;
  counselor: BackendCounselor;
  tokenType: string;
};

type BackendSignupResponse = BackendCounselor;

type BackendCheckEmailResponse = {
  available: boolean;
};

export class AuthError extends Error {
  code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'AuthError';
  }
}

async function getJson<TResponse>(path: string, headers?: HeadersInit): Promise<TResponse> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers,
      method: 'GET',
    });
  } catch {
    throw new AuthError(
      'NETWORK_ERROR',
      '서버에 연결할 수 없습니다. 백엔드 서버가 실행 중인지 확인해주세요.',
    );
  }

  const payload = parseJson<ApiSuccessResponse<TResponse> | ApiErrorResponse | TResponse>(
    await response.text(),
  );

  if (!response.ok) {
    throw createAuthError(payload);
  }

  if (!payload) {
    throw new AuthError('NETWORK_ERROR', '서버 응답을 확인할 수 없습니다.');
  }

  return unwrapApiResponse(payload);
}

async function postJson<TResponse>(
  path: string,
  body: Record<string, unknown>,
): Promise<TResponse> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      body: JSON.stringify(body),
      headers: {
        'Content-Type': 'application/json',
      },
      method: 'POST',
    });
  } catch {
    throw new AuthError(
      'NETWORK_ERROR',
      '서버에 연결할 수 없습니다. 백엔드 서버가 실행 중인지 확인해주세요.',
    );
  }

  const payload = parseJson<ApiSuccessResponse<TResponse> | ApiErrorResponse | TResponse>(
    await response.text(),
  );

  if (!response.ok) {
    throw createAuthError(payload);
  }

  if (!payload) {
    throw new AuthError('NETWORK_ERROR', '서버 응답을 확인할 수 없습니다.');
  }

  return unwrapApiResponse(payload);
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

function createAuthError(payload: ApiErrorResponse | unknown): AuthError {
  if (!isApiErrorResponse(payload)) {
    return new AuthError('NETWORK_ERROR', '요청 처리에 실패했습니다. 잠시 후 다시 시도해주세요.');
  }

  if (payload.error?.code === 'COUNSELOR_EMAIL_ALREADY_EXISTS') {
    return new AuthError('DUPLICATED_ID', '이미 가입된 이메일입니다.');
  }

  if (payload.error?.code === 'AUTH_INVALID_CREDENTIALS') {
    return new AuthError('INVALID_CREDENTIALS', '이메일 또는 비밀번호가 올바르지 않습니다.');
  }

  if (payload.error?.code === 'VALIDATION_ERROR') {
    return new AuthError('VALIDATION_ERROR', '이메일 또는 비밀번호 형식을 확인해주세요.');
  }

  return new AuthError(
    'NETWORK_ERROR',
    payload.error?.message ?? '요청 처리에 실패했습니다. 잠시 후 다시 시도해주세요.',
  );
}

function unwrapApiResponse<TResponse>(
  payload: ApiSuccessResponse<TResponse> | ApiErrorResponse | TResponse,
): TResponse {
  if (isApiSuccessResponse<TResponse>(payload)) {
    return payload.data;
  }

  return payload as TResponse;
}

function isApiErrorResponse(payload: unknown): payload is ApiErrorResponse {
  return Boolean(payload && typeof payload === 'object' && 'error' in payload);
}

function isApiSuccessResponse<TResponse>(payload: unknown): payload is ApiSuccessResponse<TResponse> {
  return Boolean(
    payload &&
      typeof payload === 'object' &&
      'success' in payload &&
      (payload as { success?: unknown }).success === true &&
      'data' in payload,
  );
}

function createSession(response: BackendLoginResponse): AuthSession {
  return {
    accessToken: response.accessToken,
    issuedAt: new Date().toISOString(),
    tokenType: response.tokenType,
    user: {
      id: String(response.counselor.counselorId),
      loginId: response.counselor.email,
    },
  };
}

function createSessionFromCounselor(
  counselor: BackendCounselor,
  currentSession: AuthSession,
): AuthSession {
  return {
    accessToken: currentSession.accessToken,
    issuedAt: currentSession.issuedAt,
    tokenType: currentSession.tokenType,
    user: {
      id: String(counselor.counselorId),
      loginId: counselor.email,
    },
  };
}

function createAuthHeaders(session: AuthSession) {
  if (!session.accessToken) {
    return undefined;
  }

  return {
    Authorization: `${session.tokenType ?? 'Bearer'} ${session.accessToken}`,
  };
}

export const authApi = {
  async checkEmail(email: string): Promise<boolean> {
    const query = new URLSearchParams({ email: email.trim() });
    const response = await getJson<BackendCheckEmailResponse>(
      `/auth/check-email?${query.toString()}`,
    );

    return response.available;
  },

  async login(request: LoginRequest): Promise<AuthSession> {
    const response = await postJson<BackendLoginResponse>('/auth/login', {
      email: request.loginId.trim(),
      password: request.password,
    });

    return createSession(response);
  },

  async me(currentSession: AuthSession): Promise<AuthSession> {
    const counselor = await getJson<BackendCounselor>('/auth/me', createAuthHeaders(currentSession));

    return createSessionFromCounselor(counselor, currentSession);
  },

  async signup(request: SignupRequest): Promise<void> {
    await postJson<BackendSignupResponse>('/auth/sign-up', {
      email: request.loginId.trim(),
      password: request.password,
    });
  },
};
