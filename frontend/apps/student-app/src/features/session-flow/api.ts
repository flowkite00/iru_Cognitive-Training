import { Platform } from 'react-native';

import type {
  AgeAuthResult,
  BackendGameType,
  ChildCreationResponse,
  GameProblemResult,
  GameResultsSaveResponse,
  TrainingSessionCompleteResponse,
  TrainingSessionNo,
  TrainingSessionStartResponse,
} from './types';

const MIN_SESSION_AGE = 1;
const MAX_SESSION_AGE = 18;
const DEFAULT_API_BASE_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:8080/api/v1'
    : 'http://localhost:8080/api/v1';

const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL ?? DEFAULT_API_BASE_URL
).replace(/\/$/, '');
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

export async function createChild(age: number): Promise<ChildCreationResponse> {
  const data = await postJson<ChildCreationResponse>('/v1.0.0/children', { age });
  assertNumber(data.childId, 'childId');
  assertNumber(data.age, 'age');
  return data;
}

export async function startTrainingSession(
  sessionNo: TrainingSessionNo,
  childId: number,
): Promise<TrainingSessionStartResponse> {
  const data = await postJson<TrainingSessionStartResponse>(
    `/v1.0.0/training-sessions/${sessionNo}`,
    { childId },
  );
  assertNumber(data.trainingSessionId, 'trainingSessionId');
  assertNumber(data.childId, 'childId');
  assertNumber(data.sessionNo, 'sessionNo');
  if (!Array.isArray(data.games)) {
    throw new Error('training session response is missing games');
  }
  data.games.forEach((game, index) => {
    assertNumber(game.sessionGameId, `games[${index}].sessionGameId`);
    assertNumber(game.gameId, `games[${index}].gameId`);
    assertNumber(game.gameOrder, `games[${index}].gameOrder`);
    if (!BACKEND_GAME_TYPES.has(game.gameType)) {
      throw new Error(`training session response has an invalid games[${index}].gameType`);
    }
    if (!Array.isArray(game.levels)) {
      throw new Error(`training session response is missing games[${index}].levels`);
    }
    game.levels.forEach((level, levelIndex) => {
      assertNumber(
        level.difficultyLevel,
        `games[${index}].levels[${levelIndex}].difficultyLevel`,
      );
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
    `/v1.0.0/training-sessions/${trainingSessionId}/games/${sessionGameId}/results`,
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
    `/v1.0.0/training-sessions/${trainingSessionId}/complete`,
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
  const url = `${API_BASE_URL}${path}`;
  const response = await fetch(url, {
    body: JSON.stringify(body),
    headers: {
      'Content-Type': 'application/json',
    },
    method: 'POST',
  });
  const responseText = await response.text().catch(() => '');
  const payload = parseApiResponse<T>(responseText);

  if (!response.ok || !payload || payload.success === false) {
    const errorMessage =
      payload && payload.success === false
        ? payload.error?.message || payload.error?.code
        : null;
    console.error('[student-app api] request failed', JSON.stringify({
      requestBody: body,
      responseBody: payload ?? responseText,
      status: response.status,
      url,
    }, null, 2));
    throw new Error(errorMessage || `API request failed: ${response.status}`);
  }

  return payload.data;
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

function assertNumber(value: unknown, fieldName: string) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error(`API response field must be a number: ${fieldName}`);
  }
}
