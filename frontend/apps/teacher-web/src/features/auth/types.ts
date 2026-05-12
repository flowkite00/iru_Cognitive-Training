export type AuthMode = 'login' | 'signup';

export type LoginRequest = {
  loginId: string;
  password: string;
};

export type SignupRequest = LoginRequest;

export type AuthUser = {
  id: string;
  loginId: string;
};

export type AuthSession = {
  accessToken?: string;
  issuedAt: string;
  tokenType?: string;
  user: AuthUser;
};

export type AuthErrorCode =
  | 'DUPLICATED_ID'
  | 'INVALID_CREDENTIALS'
  | 'MISSING_ACCOUNT'
  | 'NETWORK_ERROR'
  | 'VALIDATION_ERROR';
