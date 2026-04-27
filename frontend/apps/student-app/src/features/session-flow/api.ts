import type { AgeAuthResult } from './types';

const MIN_SESSION_AGE = 5;
const MAX_SESSION_AGE = 15;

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

function parseAge(ageInput: string) {
  const sanitizedAgeInput = sanitizeAgeInput(ageInput);

  if (sanitizedAgeInput.length === 0) {
    return null;
  }

  const age = Number(sanitizedAgeInput);

  return Number.isInteger(age) ? age : null;
}
