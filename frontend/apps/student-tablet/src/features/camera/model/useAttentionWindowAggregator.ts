import { useCallback, useMemo, useRef, useState } from 'react';

import {
  createAttentionFrameSample,
  createAttentionSummaryPayload,
  createAttentionWindowPayload,
  createInitialAttentionCalibration,
  updateAttentionCalibration,
  type AttentionFrameSample,
  type AttentionSummaryPayload,
  type AttentionWindowContext,
  type AttentionWindowPayload,
  type MediaPipeFaceResult,
} from '../../../entities/concentration';
import {
  createMockAttentionUploadClient,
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
  bufferStatus: AttentionBufferStatus;
  flushAttentionWindows: () => Promise<AttentionUploadResult>;
  handleMediaPipeResult: (result: MediaPipeFaceResult) => AttentionFrameSample;
};

const WINDOW_MS = 1000;

export const DEV_ATTENTION_CONTEXT: AttentionWindowContext = {
  trainingSessionId: 'dev-training-session',
  sessionGameId: 'dev-session-game',
  problemResultId: null,
  childId: 'dev-child',
  domainId: 'dev-domain',
  gameId: 'dev-game',
};

export const useAttentionWindowAggregator = (
  context: AttentionWindowContext = DEV_ATTENTION_CONTEXT,
): AttentionWindowAggregatorState => {
  const uploadClient = useMemo(() => createMockAttentionUploadClient(), []);
  const [latestSample, setLatestSample] = useState<AttentionFrameSample | null>(null);
  const [latestWindow, setLatestWindow] = useState<AttentionWindowPayload | null>(null);
  const [sessionSummary, setSessionSummary] =
    useState<AttentionSummaryPayload | null>(null);
  const [bufferStatus, setBufferStatus] = useState<AttentionBufferStatus>(
    uploadClient.snapshot(),
  );
  const calibrationRef = useRef(createInitialAttentionCalibration());
  const previousSampleRef = useRef<AttentionFrameSample | undefined>(undefined);
  const currentWindowSamplesRef = useRef<AttentionFrameSample[]>([]);
  const emittedWindowsRef = useRef<AttentionWindowPayload[]>([]);
  const windowStartedAtRef = useRef<number | null>(null);

  const syncBufferStatus = useCallback(() => {
    setBufferStatus(uploadClient.snapshot());
  }, [uploadClient]);

  const flushAttentionWindows = useCallback(async () => {
    const result = await uploadClient.flushAttentionWindows();
    syncBufferStatus();
    return result;
  }, [syncBufferStatus, uploadClient]);

  const emitWindowIfReady = useCallback(
    (sample: AttentionFrameSample) => {
      const windowStartedAt = windowStartedAtRef.current ?? sample.timestampMs;
      windowStartedAtRef.current = windowStartedAt;

      if (sample.timestampMs - windowStartedAt < WINDOW_MS) {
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
    },
    [context, syncBufferStatus, uploadClient],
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
      currentWindowSamplesRef.current.push(calibratedSample);
      setLatestSample(calibratedSample);
      emitWindowIfReady(calibratedSample);

      return calibratedSample;
    },
    [emitWindowIfReady],
  );

  return {
    latestSample,
    latestWindow,
    sessionSummary,
    bufferStatus,
    flushAttentionWindows,
    handleMediaPipeResult,
  };
};
