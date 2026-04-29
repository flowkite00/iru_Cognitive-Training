import { useCallback, useMemo, useRef, useState } from 'react';

import {
  createAttentionFrameSample,
  createAttentionSummaryPayload,
  createAttentionWindowPayload,
  createInitialAttentionCalibration,
  isAttentionCalibrationReady,
  updateAttentionCalibration,
  type AttentionFrameSample,
  type AttentionCalibrationState,
  type AttentionSummaryPayload,
  type AttentionWindowContext,
  type AttentionWindowPayload,
  type MediaPipeFaceResult,
} from '../../../entities/concentration';
import {
  createMockAttentionUploadClient,
  type AttentionUploadClient,
  type AttentionUploadResult,
} from '../services/attentionUploadClient';

export type AttentionBufferStatus = {
  pendingWindows: number;
  pendingSummaries: number;
  lastEnqueuedAt: number | null;
  lastFlushAt: number | null;
  lastFlushMessage: string | null;
};

export type AttentionWindowAggregatorState = {
  latestSample: AttentionFrameSample | null;
  latestWindow: AttentionWindowPayload | null;
  sessionSummary: AttentionSummaryPayload | null;
  calibrationState: AttentionCalibrationState;
  isCalibrationReady: boolean;
  bufferStatus: AttentionBufferStatus;
  flushAttentionWindows: () => Promise<AttentionUploadResult>;
  handleMediaPipeResult: (result: MediaPipeFaceResult) => AttentionFrameSample;
};

const WINDOW_MS = 1000;
const AUTO_FLUSH_WINDOW_COUNT = 5;

export const useAttentionWindowAggregator = (
  context?: AttentionWindowContext | null,
  uploadClientOverride?: AttentionUploadClient,
  options: { windowsEnabled?: boolean } = {},
): AttentionWindowAggregatorState => {
  const windowsEnabled = (options.windowsEnabled ?? true) && context != null;
  const defaultUploadClient = useMemo(() => createMockAttentionUploadClient(), []);
  const uploadClient = uploadClientOverride ?? defaultUploadClient;
  const [latestSample, setLatestSample] = useState<AttentionFrameSample | null>(null);
  const [latestWindow, setLatestWindow] = useState<AttentionWindowPayload | null>(null);
  const [sessionSummary, setSessionSummary] =
    useState<AttentionSummaryPayload | null>(null);
  const [calibrationState, setCalibrationState] =
    useState<AttentionCalibrationState>(() => createInitialAttentionCalibration());
  const [isCalibrationReadyState, setIsCalibrationReadyState] = useState(false);
  const [bufferStatus, setBufferStatus] = useState<AttentionBufferStatus>(
    uploadClient.snapshot(),
  );
  const calibrationRef = useRef(calibrationState);
  const previousSampleRef = useRef<AttentionFrameSample | undefined>(undefined);
  const currentWindowSamplesRef = useRef<AttentionFrameSample[]>([]);
  const emittedWindowsRef = useRef<AttentionWindowPayload[]>([]);
  const isFlushingRef = useRef(false);
  const windowStartedAtRef = useRef<number | null>(null);

  const syncBufferStatus = useCallback(() => {
    setBufferStatus(uploadClient.snapshot());
  }, [uploadClient]);

  const flushAttentionWindows = useCallback(async () => {
    if (isFlushingRef.current) {
      return {
        ok: true,
        uploadedWindows: 0,
        uploadedSummaries: 0,
        uploadedAtMs: Date.now(),
        message: 'attention-flush-already-running',
      };
    }

    isFlushingRef.current = true;
    try {
      const result = await uploadClient.flushAttentionWindows();
      syncBufferStatus();
      return result;
    } finally {
      isFlushingRef.current = false;
    }
  }, [syncBufferStatus, uploadClient]);

  const emitWindowIfReady = useCallback(
    (sample: AttentionFrameSample) => {
      const windowStartedAt = windowStartedAtRef.current ?? sample.timestampMs;
      windowStartedAtRef.current = windowStartedAt;

      if (sample.timestampMs - windowStartedAt < WINDOW_MS) {
        return;
      }

      if (context == null) {
        currentWindowSamplesRef.current = [];
        windowStartedAtRef.current = sample.timestampMs;
        syncBufferStatus();
        return;
      }

      const payload = createAttentionWindowPayload(
        currentWindowSamplesRef.current,
        context,
      );

      if (!payload) {
        currentWindowSamplesRef.current = [];
        windowStartedAtRef.current = sample.timestampMs;
        return;
      }

      uploadClient.enqueueAttentionWindow(payload);
      emittedWindowsRef.current = [...emittedWindowsRef.current, payload];
      const summary = createAttentionSummaryPayload(
        emittedWindowsRef.current,
        'SESSION',
        context,
      );

      if (summary) {
        uploadClient.enqueueAttentionSummary(summary);
        setSessionSummary(summary);
      }

      setLatestWindow(payload);
      currentWindowSamplesRef.current = [];
      windowStartedAtRef.current = sample.timestampMs;
      syncBufferStatus();

      if (
        uploadClient.snapshot().pendingWindows >= AUTO_FLUSH_WINDOW_COUNT &&
        !isFlushingRef.current
      ) {
        flushAttentionWindows().catch(() => {
          isFlushingRef.current = false;
          syncBufferStatus();
        });
      }
    },
    [context, flushAttentionWindows, syncBufferStatus, uploadClient],
  );

  const handleMediaPipeResult = useCallback(
    (result: MediaPipeFaceResult) => {
      const sample = createAttentionFrameSample({
        result,
        previousSample: previousSampleRef.current,
        baselineEAR: calibrationRef.current.baselineEAR,
      });
      calibrationRef.current = updateAttentionCalibration(
        calibrationRef.current,
        sample,
      );
      const calibratedSample =
        sample.baselineEAR == null && calibrationRef.current.baselineEAR != null
          ? {
              ...sample,
              baselineEAR: calibrationRef.current.baselineEAR,
              earRatio:
                sample.avgEAR == null || calibrationRef.current.baselineEAR <= 0
                  ? null
                  : sample.avgEAR / calibrationRef.current.baselineEAR,
            }
          : sample;

      previousSampleRef.current = calibratedSample;
      setLatestSample(calibratedSample);
      setCalibrationState(calibrationRef.current);
      setIsCalibrationReadyState(
        isAttentionCalibrationReady(calibrationRef.current, calibratedSample.timestampMs),
      );

      if (windowsEnabled) {
        currentWindowSamplesRef.current.push(calibratedSample);
        emitWindowIfReady(calibratedSample);
      } else {
        currentWindowSamplesRef.current = [];
        windowStartedAtRef.current = null;
      }

      return calibratedSample;
    },
    [emitWindowIfReady, windowsEnabled],
  );

  return {
    latestSample,
    latestWindow,
    sessionSummary,
    calibrationState,
    isCalibrationReady: isCalibrationReadyState,
    bufferStatus,
    flushAttentionWindows,
    handleMediaPipeResult,
  };
};
