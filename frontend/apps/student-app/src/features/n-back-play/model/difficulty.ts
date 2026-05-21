import type { NBackDifficultyLevel } from './types';

export type NBackGuideBackLevel = 1 | 2;

export function toNBackDifficultyLevel(value: unknown): NBackDifficultyLevel | null {
  return value === 1 || value === 2 || value === 3 ? value : null;
}

export function getNBackGuideBackLevel(difficultyLevel: NBackDifficultyLevel): NBackGuideBackLevel {
  return difficultyLevel === 3 ? 2 : 1;
}

export function getNBackGuideBackLevelFromBackLevel(backLevel: unknown): NBackGuideBackLevel | null {
  if (typeof backLevel !== 'number' || !Number.isFinite(backLevel) || backLevel < 1) {
    return null;
  }

  return backLevel >= 2 ? 2 : 1;
}
