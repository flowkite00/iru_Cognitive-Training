export type SerialExecutionMode = 'CENTER' | 'HOME';

export function getExpectedExecutionModeForSerialCode(
  serialCode?: string | null,
): SerialExecutionMode | null {
  const normalizedSerialCode = serialCode?.trim().toUpperCase() ?? '';

  if (normalizedSerialCode.startsWith('CH-')) {
    return 'CENTER';
  }

  if (normalizedSerialCode.startsWith('TMP-')) {
    return 'HOME';
  }

  return null;
}

export function isSerialCodeExecutionModeMatched({
  executionMode,
  serialCode,
}: {
  executionMode?: string | null;
  serialCode?: string | null;
}) {
  const expectedExecutionMode = getExpectedExecutionModeForSerialCode(serialCode);

  return (
    expectedExecutionMode == null ||
    executionMode?.trim().toUpperCase() === expectedExecutionMode
  );
}
