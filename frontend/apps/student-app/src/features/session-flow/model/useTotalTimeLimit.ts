import { useEffect, useRef } from 'react';

export function useTotalTimeLimit({
  durationMs,
  isRunning,
  onExpire,
  preserveRemainingOnStop = false,
  resetKey,
}: {
  durationMs: number;
  isRunning: boolean;
  onExpire: () => void;
  preserveRemainingOnStop?: boolean;
  resetKey: number | string;
}) {
  const onExpireRef = useRef(onExpire);
  const remainingMsRef = useRef(durationMs);
  const timeoutStartedAtRef = useRef<number | null>(null);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    remainingMsRef.current = durationMs;
    timeoutStartedAtRef.current = null;
  }, [durationMs, resetKey]);

  useEffect(() => {
    if (!isRunning || durationMs <= 0) {
      return;
    }

    const timeoutDurationMs = Math.max(
      preserveRemainingOnStop ? remainingMsRef.current : durationMs,
      0,
    );
    timeoutStartedAtRef.current = Date.now();
    const timeout = setTimeout(() => {
      timeoutStartedAtRef.current = null;
      remainingMsRef.current = 0;
      onExpireRef.current();
    }, timeoutDurationMs);

    return () => {
      clearTimeout(timeout);

      if (timeoutStartedAtRef.current != null && preserveRemainingOnStop) {
        remainingMsRef.current = Math.max(
          remainingMsRef.current - (Date.now() - timeoutStartedAtRef.current),
          0,
        );
      }

      timeoutStartedAtRef.current = null;
    };
  }, [durationMs, isRunning, preserveRemainingOnStop, resetKey]);
}
