export type ShadowMatchDifficultyLevel = 1 | 2 | 3;

export function toShadowMatchDifficultyLevel(value: unknown): ShadowMatchDifficultyLevel | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }

  if (value <= 1) {
    return 1;
  }

  if (value === 2) {
    return 2;
  }

  return 3;
}

export function toShadowMatchIntroPracticeDifficultyLevel(
  value: ShadowMatchDifficultyLevel,
): ShadowMatchDifficultyLevel {
  if (value === 1) {
    return 2;
  }

  if (value === 2) {
    return 1;
  }

  return value;
}
