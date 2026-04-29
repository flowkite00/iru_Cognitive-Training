import { useEffect, useRef } from 'react';

export function useTotalTimeLimit({
  durationMs,
  isRunning,
  onExpire,
  resetKey,
}: {
  durationMs: number;
  isRunning: boolean;
  onExpire: () => void;
  resetKey: number | string;
}) {
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (!isRunning || durationMs <= 0) {
      return;
    }

    const timeout = setTimeout(() => {
      onExpireRef.current();
    }, durationMs);

    return () => clearTimeout(timeout);
  }, [durationMs, isRunning, resetKey]);
}
