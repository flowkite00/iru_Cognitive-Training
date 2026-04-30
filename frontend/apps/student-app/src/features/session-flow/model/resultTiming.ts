const pad = (value: number, length = 2) => String(value).padStart(length, '0');

export function toBackendTimestamp(timestampMs: number): string {
  const date = new Date(timestampMs);

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}

export function createResultTiming({
  gameStartedAt,
  submittedAt,
  trialStartedAt,
}: {
  gameStartedAt?: number | null;
  submittedAt: number;
  trialStartedAt?: number | null;
}) {
  return {
    startedAt: toBackendTimestamp(trialStartedAt ?? gameStartedAt ?? submittedAt),
    submittedAt: toBackendTimestamp(submittedAt),
  };
}
