import type {
  AuthErrorCode,
  AuthSession,
  LoginRequest,
  SignupRequest,
} from './types';

const accountStorageKey = 'teacher-web:auth:accounts';

type StoredAccount = {
  createdAt: string;
  loginId: string;
  passwordHash: string;
};

export class AuthError extends Error {
  code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'AuthError';
  }
}

function normalizeLoginId(loginId: string) {
  return loginId.trim().toLowerCase();
}

function readAccounts() {
  const rawAccounts = window.localStorage.getItem(accountStorageKey);

  if (!rawAccounts) {
    return [] as StoredAccount[];
  }

  try {
    const parsedAccounts = JSON.parse(rawAccounts);

    if (!Array.isArray(parsedAccounts)) {
      return [];
    }

    return parsedAccounts.filter(
      (account): account is StoredAccount =>
        typeof account?.loginId === 'string' &&
        typeof account?.passwordHash === 'string' &&
        typeof account?.createdAt === 'string',
    );
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StoredAccount[]) {
  window.localStorage.setItem(accountStorageKey, JSON.stringify(accounts));
}

function waitForMockNetwork() {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 280);
  });
}

async function createPasswordHash(password: string) {
  const digest = await window.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(password),
  );

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function createSession(loginId: string): AuthSession {
  return {
    issuedAt: new Date().toISOString(),
    user: {
      id: normalizeLoginId(loginId),
      loginId: loginId.trim(),
    },
  };
}

export const authApi = {
  async login(request: LoginRequest): Promise<AuthSession> {
    await waitForMockNetwork();

    const loginId = normalizeLoginId(request.loginId);
    const passwordHash = await createPasswordHash(request.password);
    const account = readAccounts().find((item) => normalizeLoginId(item.loginId) === loginId);

    if (!account) {
      throw new AuthError('MISSING_ACCOUNT', '가입된 아이디가 없습니다.');
    }

    if (account.passwordHash !== passwordHash) {
      throw new AuthError('INVALID_CREDENTIALS', '아이디 또는 비밀번호가 올바르지 않습니다.');
    }

    return createSession(account.loginId);
  },

  async signup(request: SignupRequest): Promise<void> {
    await waitForMockNetwork();

    const accounts = readAccounts();
    const loginId = normalizeLoginId(request.loginId);
    const isDuplicated = accounts.some((account) => normalizeLoginId(account.loginId) === loginId);

    if (isDuplicated) {
      throw new AuthError('DUPLICATED_ID', '이미 사용 중인 아이디입니다.');
    }

    writeAccounts([
      ...accounts,
      {
        createdAt: new Date().toISOString(),
        loginId: request.loginId.trim(),
        passwordHash: await createPasswordHash(request.password),
      },
    ]);
  },
};
