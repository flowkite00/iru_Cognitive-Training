import type { ImageSourcePropType } from 'react-native';

import type { BackendGameLevel } from '../types';

export type BackendPayloadLevel = {
  level: BackendGameLevel;
  payload: Record<string, unknown>;
};

export function getPayloadLevels(
  levels: BackendGameLevel[],
  context: string,
): BackendPayloadLevel[] {
  if (levels.length === 0) {
    throw new Error(`${context}: backend levels are empty.`);
  }

  return levels.map((level, index) => ({
    level,
    payload: requireRecord(level.payload, `${context}.levels[${index}].payload`),
  }));
}

export function requireRecord(
  value: unknown,
  context: string,
): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${context}: expected object payload.`);
  }

  return value as Record<string, unknown>;
}

export function requireArray(value: unknown, context: string): unknown[] {
  if (!Array.isArray(value)) {
    throw new Error(`${context}: expected array.`);
  }

  return value;
}

export function requireNumberArray(value: unknown, context: string): number[] {
  return requireArray(value, context).map((item, index) => {
    if (typeof item !== 'number' || !Number.isFinite(item)) {
      throw new Error(`${context}[${index}]: expected number.`);
    }

    return item;
  });
}

export function requireString(
  record: Record<string, unknown>,
  key: string,
  context: string,
): string {
  const value = record[key];

  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`${context}.${key}: expected non-empty string.`);
  }

  return value;
}

export function requireNumber(
  record: Record<string, unknown>,
  key: string,
  context: string,
): number {
  const value = record[key];

  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${context}.${key}: expected number.`);
  }

  return value;
}

export function requirePositiveNumber(
  record: Record<string, unknown>,
  key: string,
  context: string,
): number {
  const value = requireNumber(record, key, context);

  if (value <= 0) {
    throw new Error(`${context}.${key}: expected positive number.`);
  }

  return value;
}

export function requireBoolean(
  record: Record<string, unknown>,
  key: string,
  context: string,
): boolean {
  const value = record[key];

  if (typeof value !== 'boolean') {
    throw new Error(`${context}.${key}: expected boolean.`);
  }

  return value;
}

export function optionalNumber(
  record: Record<string, unknown>,
  key: string,
): number | undefined {
  const value = record[key];

  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

export function optionalString(
  record: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = record[key];

  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export function optionalBoolean(
  record: Record<string, unknown>,
  key: string,
): boolean | undefined {
  const value = record[key];

  return typeof value === 'boolean' ? value : undefined;
}

export function toImageSource(uri: string, context: string): ImageSourcePropType {
  if (!/^https?:\/\//.test(uri)) {
    throw new Error(`${context}: expected http image url.`);
  }

  return { uri };
}

export function toPositiveSeconds(milliseconds: number) {
  return Math.max(1, Math.ceil(milliseconds / 1000));
}

export function toNullableProblemId(value: string | number): number | null {
  const numericValue = typeof value === 'number' ? value : Number(value);

  return Number.isInteger(numericValue) && numericValue > 0 ? numericValue : null;
}

export function requireDifficultyLevel<T extends number>(
  value: unknown,
  allowedValues: readonly T[],
  context: string,
): T {
  if (typeof value === 'number' && allowedValues.includes(value as T)) {
    return value as T;
  }

  throw new Error(`${context}: expected one of ${allowedValues.join(', ')}.`);
}
