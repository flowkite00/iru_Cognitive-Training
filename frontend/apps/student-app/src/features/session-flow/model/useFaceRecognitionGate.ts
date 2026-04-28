import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type {
  FaceRecognitionDetector,
  FaceRecognitionResult,
  FaceRecognitionStatus,
} from '../types';
import { saveFaceRecognitionResult } from './store';

type UseFaceRecognitionGateParams = {
  detector?: FaceRecognitionDetector;
  onCompleted: () => void;
  redirectDelayMs?: number;
};

type UseFaceRecognitionGateResult = {
  completeFaceRecognition: () => void;
  recognizeFace: (result?: Omit<FaceRecognitionResult, 'recognizedAt'>) => void;
  status: FaceRecognitionStatus;
};

const DEFAULT_REDIRECT_DELAY_MS = 1100;

export function useFaceRecognitionGate({
  detector,
  onCompleted,
  redirectDelayMs = DEFAULT_REDIRECT_DELAY_MS,
}: UseFaceRecognitionGateParams): UseFaceRecognitionGateResult {
  const [status, setStatus] = useState<FaceRecognitionStatus>('scanning');
  const completedRef = useRef(false);
  const redirectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleFaceRecognized = useCallback(
    (recognitionResult?: Omit<FaceRecognitionResult, 'recognizedAt'>) => {
      if (completedRef.current) {
        return;
      }

      completedRef.current = true;

      saveFaceRecognitionResult({
        confidence: recognitionResult?.confidence,
        recognizedAt: Date.now(),
        source: recognitionResult?.source ?? 'development-mock',
      });
      setStatus('recognized');

      redirectTimeoutRef.current = setTimeout(() => {
        onCompleted();
      }, redirectDelayMs);
    },
    [onCompleted, redirectDelayMs],
  );

  useEffect(() => {
    const stopDetector = detector?.start({
      onFaceRecognized: handleFaceRecognized,
    });

    return () => {
      stopDetector?.();

      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current);
      }
    };
  }, [detector, handleFaceRecognized]);

  return useMemo(
    () => ({
      completeFaceRecognition: () =>
        handleFaceRecognized({
          confidence: 1,
          source: 'development-mock',
        }),
      recognizeFace: handleFaceRecognized,
      status,
    }),
    [handleFaceRecognized, status],
  );
}

export function createDevelopmentFaceRecognitionDetector(): FaceRecognitionDetector {
  return {
    start: () => () => {},
  };
}
