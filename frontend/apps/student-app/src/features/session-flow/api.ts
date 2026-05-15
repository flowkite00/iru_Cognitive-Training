import { normalizeStudentApiBaseUrl } from './model/apiBaseUrl';
import type {
  AgeAuthResult,
  BackendGameType,
  ChildCreationResponse,
  ChildRewardResponse,
  GameProblemResult,
  GameResultsSaveResponse,
  TrainingSessionCompleteResponse,
  TrainingSessionNo,
  TrainingSessionRewardResponse,
  TrainingSessionStartResponse,
  ValidateSerialResponse,
} from './types';

const MIN_SESSION_AGE = 6;
const MAX_SESSION_AGE = 15;

const API_BASE_URL = normalizeApiBaseUrl(
  requirePublicEnv('EXPO_PUBLIC_API_BASE_URL', process.env.EXPO_PUBLIC_API_BASE_URL),
);
const API_VERSION_PATH = normalizeApiPath(
  requirePublicEnv('EXPO_PUBLIC_API_VERSION_PATH', process.env.EXPO_PUBLIC_API_VERSION_PATH),
);
const API_REQUEST_TIMEOUT_MS = 15000;
const BACKEND_GAME_TYPES = new Set<BackendGameType>([
  'DIGIT_SPAN',
  'GO_NOGO',
  'HANOI',
  'N_BACK',
  'RAVEN_MATRIX',
  'RAVEN_PUZZLE',
  'REASONING_SPEECH',
  'SHADOW',
  'SOCIAL_SKILL',
  'STAR_POSITION_MEMORY',
  'TAP_ON_SOUND',
  'VOCABULARY_COMPREHENSION',
]);

type ApiSuccessResponse<T> = {
  data: T;
  meta?: {
    requestId?: string;
  };
  success: true;
};

type ApiErrorResponse = {
  error?: {
    code?: string;
    message?: string;
  };
  success: false;
};

type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

type AppSelectedGameResponse = {
  domainId: number;
  gameId: number;
  gameOrder: number;
  gameType: BackendGameType;
  payload: unknown;
  sessionGameId: number;
  sessionGameStatus?: string | null;
};

type AppTrainingSessionStartResponse = {
  childId: number;
  completedSessionGameIds?: number[];
  games: AppSelectedGameResponse[];
  nextSessionGameId?: number | null;
  status: string;
  trainingAssignmentId: number;
  trainingSessionId: number;
};

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly code: string | null,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export function isChildNotFoundError(error: unknown) {
  return (
    error instanceof ApiRequestError &&
    (error.code === 'V1_CHILD_NOT_FOUND' || error.message === 'childId does not exist')
  );
}

export function authenticateAge(ageInput: string): AgeAuthResult {
  const age = parseAge(ageInput);

  if (age === null || age < MIN_SESSION_AGE || age > MAX_SESSION_AGE) {
    return { ok: false, reason: 'invalid-age' };
  }

  return {
    ok: true,
    session: {
      age,
      verifiedAt: Date.now(),
    },
  };
}

export function sanitizeAgeInput(ageInput: string) {
  return ageInput.replace(/\D/g, '').slice(0, 2);
}

export function sanitizeSerialInput(serialInput: string) {
  return serialInput.replace(/\s/g, '').toUpperCase().slice(0, 32);
}

export async function createChild(
  age: number,
  affiliation?: string | null,
): Promise<ChildCreationResponse> {
  const normalizedAffiliation = affiliation?.trim() || null;
  const data = await postJson<ChildCreationResponse>('/children', {
    affiliation: normalizedAffiliation,
    age,
  });
  assertNumber(data.childId, 'childId');
  assertNumber(data.age, 'age');
  return data;
}

export async function validateSerialCode(serialCode: string): Promise<ValidateSerialResponse> {
  const data = await postAppJson<ValidateSerialResponse>('/training-sessions/validate-serial', {
    serialCode,
  });
  assertNumber(data.childId, 'childId');
  assertNumber(data.trainingAssignmentId, 'trainingAssignmentId');
  if (!Array.isArray(data.games)) {
    throw new Error('validate serial response is missing games');
  }
  data.games.forEach((game, index) => {
    assertNumber(game.gameId, `games[${index}].gameId`);
    assertNumber(game.difficultyLevel, `games[${index}].difficultyLevel`);
    if (!BACKEND_GAME_TYPES.has(game.gameType)) {
      throw new Error(`validate serial response has an invalid games[${index}].gameType`);
    }
  });
  return data;
}

export async function getChildReward(childId: number): Promise<ChildRewardResponse> {
  const data = await getAppJson<ChildRewardResponse>(`/children/${childId}/reward-progress`);
  assertNumber(data.childId, 'childId');
  assertNumber(data.stampCount, 'stampCount');
  assertNumber(data.maxStampCount, 'maxStampCount');
  return data;
}

export async function rewardTrainingSession({
  childId,
  trainingSessionId,
}: {
  childId: number;
  trainingSessionId: number;
}): Promise<TrainingSessionRewardResponse> {
  const data = await postAppJson<TrainingSessionRewardResponse>(
    `/training-sessions/${trainingSessionId}/reward`,
    { childId },
  );
  assertNumber(data.childId, 'childId');
  assertNumber(data.trainingSessionId, 'trainingSessionId');
  assertNumber(data.stampCountBefore, 'stampCountBefore');
  assertNumber(data.stampCountAfter, 'stampCountAfter');
  assertNumber(data.maxStampCount, 'maxStampCount');
  return data;
}

export async function createAssignedTrainingSession({
  childId,
  trainingAssignmentId,
}: {
  childId: number;
  trainingAssignmentId: number;
}): Promise<TrainingSessionStartResponse> {
  const data = await postAppJson<AppTrainingSessionStartResponse>('/training-sessions', {
    childId,
    trainingAssignmentId,
  });
  return toTrainingSessionStartResponse(data);
}

export async function getActiveTrainingSession(
  childId: number,
): Promise<TrainingSessionStartResponse | null> {
  try {
    const data = await getAppJson<AppTrainingSessionStartResponse>(
      `/children/${childId}/training-sessions/active`,
      { quietErrorCodes: ['NO_ACTIVE_TRAINING_ASSIGNMENT'] },
    );
    return toTrainingSessionStartResponse(data);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

function toTrainingSessionStartResponse(
  data: AppTrainingSessionStartResponse,
): TrainingSessionStartResponse {
  assertNumber(data.trainingSessionId, 'trainingSessionId');
  assertNumber(data.childId, 'childId');
  assertNumber(data.trainingAssignmentId, 'trainingAssignmentId');
  if (!Array.isArray(data.games)) {
    throw new Error('training session response is missing games');
  }
  if (
    data.completedSessionGameIds != null &&
    !Array.isArray(data.completedSessionGameIds)
  ) {
    throw new Error('training session response has invalid completedSessionGameIds');
  }

  return {
    childId: data.childId,
    completedSessionGameIds: data.completedSessionGameIds?.filter(
      (sessionGameId): sessionGameId is number =>
        typeof sessionGameId === 'number' && Number.isFinite(sessionGameId),
    ),
    games: data.games.map((game, index) => {
      assertNumber(game.sessionGameId, `games[${index}].sessionGameId`);
      assertNumber(game.domainId, `games[${index}].domainId`);
      assertNumber(game.gameId, `games[${index}].gameId`);
      assertNumber(game.gameOrder, `games[${index}].gameOrder`);
      if (!BACKEND_GAME_TYPES.has(game.gameType)) {
        throw new Error(`training session response has an invalid games[${index}].gameType`);
      }

      return {
        domainId: game.domainId,
        gameId: game.gameId,
        gameOrder: game.gameOrder,
        gameType: game.gameType,
        levels: [
          {
            difficultyLevel: 0,
            payload: game.payload,
            problemCount: 0,
          },
        ],
        sessionGameId: game.sessionGameId,
      };
    }),
    nextSessionGameId:
      typeof data.nextSessionGameId === 'number' && Number.isFinite(data.nextSessionGameId)
        ? data.nextSessionGameId
        : null,
    sessionNo: 1,
    status: data.status,
    trainingAssignmentId: data.trainingAssignmentId,
    trainingSessionId: data.trainingSessionId,
  };
}

export async function startTrainingSession(
  sessionNo: TrainingSessionNo,
  childId: number,
): Promise<TrainingSessionStartResponse> {
  const data = await postJson<TrainingSessionStartResponse>(`/training-sessions/${sessionNo}`, {
    childId,
  });
  assertNumber(data.trainingSessionId, 'trainingSessionId');
  assertNumber(data.childId, 'childId');
  assertNumber(data.sessionNo, 'sessionNo');
  if (!Array.isArray(data.games)) {
    throw new Error('training session response is missing games');
  }
  data.games.forEach((game, index) => {
    assertNumber(game.sessionGameId, `games[${index}].sessionGameId`);
    assertNumber(game.domainId, `games[${index}].domainId`);
    assertNumber(game.gameId, `games[${index}].gameId`);
    assertNumber(game.gameOrder, `games[${index}].gameOrder`);
    if (!BACKEND_GAME_TYPES.has(game.gameType)) {
      throw new Error(`training session response has an invalid games[${index}].gameType`);
    }
    if (!Array.isArray(game.levels)) {
      throw new Error(`training session response is missing games[${index}].levels`);
    }
    game.levels.forEach((level, levelIndex) => {
      assertNumber(level.difficultyLevel, `games[${index}].levels[${levelIndex}].difficultyLevel`);
      assertNumber(level.problemCount, `games[${index}].levels[${levelIndex}].problemCount`);
    });
  });
  return data;
}

export async function saveGameResults({
  gameId,
  results,
  sessionGameId,
  trainingSessionId,
}: {
  gameId: number;
  results: GameProblemResult[];
  sessionGameId: number;
  trainingSessionId: number;
}): Promise<GameResultsSaveResponse> {
  const data = await postJson<GameResultsSaveResponse>(
    `/training-sessions/${trainingSessionId}/games/${sessionGameId}/results`,
    {
      gameId,
      results,
    },
  );
  assertNumber(data.trainingSessionId, 'trainingSessionId');
  assertNumber(data.sessionGameId, 'sessionGameId');
  assertNumber(data.gameId, 'gameId');
  assertNumber(data.receivedCount, 'receivedCount');
  return data;
}

export async function completeTrainingSession(
  trainingSessionId: number,
  totalDurationSeconds?: number | null,
): Promise<TrainingSessionCompleteResponse> {
  const data = await postJson<TrainingSessionCompleteResponse>(
    `/training-sessions/${trainingSessionId}/complete`,
    totalDurationSeconds == null ? {} : { totalDurationSeconds },
  );
  assertNumber(data.trainingSessionId, 'trainingSessionId');
  return data;
}

function parseAge(ageInput: string) {
  const sanitizedAgeInput = sanitizeAgeInput(ageInput);

  if (sanitizedAgeInput.length === 0) {
    return null;
  }

  const age = Number(sanitizedAgeInput);

  return Number.isInteger(age) ? age : null;
}

async function postJson<T>(path: string, body: object): Promise<T> {
  const url = `${API_BASE_URL}${API_VERSION_PATH}${normalizeApiPath(path)}`;
  return postJsonToUrl<T>(url, body);
}

async function postAppJson<T>(path: string, body: object): Promise<T> {
  const url = `${API_BASE_URL}/app${normalizeApiPath(path)}`;
  return postJsonToUrl<T>(url, body);
}

type ApiRequestOptions = {
  quietErrorCodes?: string[];
};

async function getAppJson<T>(path: string, options?: ApiRequestOptions): Promise<T> {
  const url = `${API_BASE_URL}/app${normalizeApiPath(path)}`;
  return fetchJsonToUrl<T>(url, options);
}

async function postJsonToUrl<T>(url: string, body: object): Promise<T> {
  let response: Response;

  logApiRequest('POST', url, body);

  try {
    response = await fetchWithTimeout(url, {
      body: JSON.stringify(body),
      headers: {
        'Content-Type': 'application/json',
      },
      method: 'POST',
    });
  } catch (error) {
    console.error('[student-app api] request error', {
      baseUrl: API_BASE_URL,
      error,
      requestBody: body,
      url,
    });
    throw error;
  }

  const responseText = await response.text().catch(() => '');
  const payload = parseApiResponse<T>(responseText);

  if (!response.ok || !payload || payload.success === false) {
    const errorCode = payload && payload.success === false ? payload.error?.code ?? null : null;
    const errorMessage =
      payload && payload.success === false ? payload.error?.message || payload.error?.code : null;
    console.error(
      '[student-app api] request failed',
      JSON.stringify(
        {
          requestBody: body,
          responseBody: payload ?? responseText,
          status: response.status,
          url,
        },
        null,
        2,
      ),
    );
    throw new ApiRequestError(
      errorMessage || `API request failed: ${response.status}`,
      errorCode,
      response.status,
    );
  }

  logApiResponse('POST', url, response.status);

  return payload.data;
}

async function fetchJsonToUrl<T>(url: string, options?: ApiRequestOptions): Promise<T> {
  let response: Response;

  logApiRequest('GET', url);

  try {
    response = await fetchWithTimeout(url, {
      method: 'GET',
    });
  } catch (error) {
    console.error('[student-app api] request error', {
      baseUrl: API_BASE_URL,
      error,
      url,
    });
    throw error;
  }

  const responseText = await response.text().catch(() => '');
  const payload = parseApiResponse<T>(responseText);

  if (!response.ok || !payload || payload.success === false) {
    const errorCode = payload && payload.success === false ? payload.error?.code ?? null : null;
    const errorMessage =
      payload && payload.success === false ? payload.error?.message || payload.error?.code : null;
    if (!shouldSuppressApiErrorLog({ errorCode, options, url })) {
      console.error(
        '[student-app api] request failed',
        JSON.stringify(
          {
            responseBody: payload ?? responseText,
            status: response.status,
            url,
          },
          null,
          2,
        ),
      );
    }
    throw new ApiRequestError(
      errorMessage || `API request failed: ${response.status}`,
      errorCode,
      response.status,
    );
  }

  logApiResponse('GET', url, response.status);

  return payload.data;
}

function shouldSuppressApiErrorLog({
  errorCode,
  options,
  url,
}: {
  errorCode: string | null;
  options?: ApiRequestOptions;
  url: string;
}) {
  if (errorCode && options?.quietErrorCodes?.includes(errorCode)) {
    return true;
  }

  return (
    errorCode === 'NO_ACTIVE_TRAINING_ASSIGNMENT' &&
    url.includes('/children/') &&
    url.includes('/training-sessions/active')
  );
}

function logApiRequest(method: 'GET' | 'POST', url: string, requestBody?: object) {
  console.warn(
    '[student-app api] request',
    JSON.stringify(
      {
        method,
        requestBody,
        url,
      },
      null,
      2,
    ),
  );
}

function logApiResponse(method: 'GET' | 'POST', url: string, status: number) {
  console.warn(
    '[student-app api] response',
    JSON.stringify(
      {
        method,
        status,
        url,
      },
      null,
      2,
    ),
  );
}

async function fetchWithTimeout(url: string, init: RequestInit) {
  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, API_REQUEST_TIMEOUT_MS);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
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

function requirePublicEnv(
  name: 'EXPO_PUBLIC_API_BASE_URL' | 'EXPO_PUBLIC_API_VERSION_PATH',
  value: string | undefined,
) {
  if (!value) {
    throw new Error(`${name} is required. Add it to apps/student-app/.env.`);
  }

  return value;
}

function normalizeApiBaseUrl(value: string) {
  const trimmedValue = value.trim();

  if (!/^https?:\/\//.test(trimmedValue)) {
    throw new Error('EXPO_PUBLIC_API_BASE_URL must start with http:// or https://.');
  }

  return normalizeStudentApiBaseUrl(trimmedValue);
}

function normalizeApiPath(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return '';
  }

  const path = trimmedValue.startsWith('/') ? trimmedValue : `/${trimmedValue}`;

  return path.replace(/\/+$/, '');
}

function assertNumber(value: unknown, fieldName: string) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error(`API response field must be a number: ${fieldName}`);
  }
}
