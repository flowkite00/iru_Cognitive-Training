import { useCallback, useRef, useState } from 'react';

import type {
  TrainingAreaId,
  TrainingGameId,
} from '@/src/entities/training-game';
import type { LearningSessionId } from '@/src/features/session-flow/types';

import {
  createInitialAttentionCalibration,
  isAttentionCalibrationReady,
  updateAttentionCalibration,
  type AttentionCalibrationState,
} from './attentionCalibration';
import {
  createAttentionFrameSample,
} from './attentionFeatures';
import {
  attentionStateFromRuntimeStatus,
  createModelWindowMetrics,
  isMlInferenceConfigured,
  requestMlAttentionPrediction,
  runtimeStatusFromMlPrediction,
  type AttentionInferenceSnapshot,
  type AttentionInferenceSource,
} from './attentionInference';
import {
  createAttentionRuntimeState,
  evaluateDistanceState,
  stabilizeDistanceState,
  type AttentionRuntimeLabel,
  type AttentionRuntimeState,
  type WindowMetrics,
} from './attentionRuntimeModel';
import type {
  AttentionDisplayStatus,
  AttentionFrameSample,
  AttentionState,
  MediaPipeFaceResult,
} from './types';
import {
  appendAttentionSample,
  getAttentionBufferDebugSnapshot,
  type SessionAttentionSample,
} from '../../session-flow/model/store';

export type AttentionMonitorContext = {
  areaId: TrainingAreaId;
  gameId: TrainingGameId;
  sessionId: LearningSessionId;
};

export type AttentionMonitorState = {
  calibrationState: AttentionCalibrationState;
  displayStatus: AttentionDisplayStatus;
  inferenceSource: AttentionInferenceSource;
  isCalibrationReady: boolean;
  latestSample: SessionAttentionSample | null;
  lowEarDurationMs: number;
  modelPredictionLabel: string | null;
  modelUsedFeatureCount: number | null;
  runtimeStatus: AttentionRuntimeLabel;
  sampleCount: number;
  sessionBufferSampleCount: number;
  sessionWindowCount: number;
  windowAttentionState: AttentionState | null;
};

const WINDOW_MS = 2000;
const ML_PREDICTION_INTERVAL_MS = 2000;

const mean = (values: number[]): number =>
  values.length === 0
    ? 0
    : values.reduce((sum, value) => sum + value, 0) / values.length;

const createDistanceMetrics = (samples: AttentionFrameSample[]): WindowMetrics => ({
  selectedFaceArea_mean: mean(samples.map(sample => sample.selectedFaceArea)),
  inputQualityScore_mean: mean(samples.map(sample => sample.inputQualityScore)),
  faceDetectedScore_mean: mean(samples.map(sample => sample.faceDetectedScore)),
  facePresent_mean: mean(samples.map(sample => (sample.facePresent ? 1 : 0))),
  faceCenteredScore_mean: mean(samples.map(sample => sample.faceCenteredScore)),
});

const durationForSamples = (
  samples: AttentionFrameSample[],
  predicate: (sample: AttentionFrameSample) => boolean,
): number =>
  samples.reduce((total, sample, index) => {
    if (!predicate(sample)) {
      return total;
    }

    const next = samples[index + 1];
    const fallbackStepMs = samples.length > 1
      ? Math.max(1, samples[samples.length - 1].timestampMs - samples[0].timestampMs) /
        samples.length
      : 0;
    const step = next
      ? Math.max(1, next.timestampMs - sample.timestampMs)
      : fallbackStepMs;

    return total + step;
  }, 0);

const dominantWindowState = (
  samples: AttentionFrameSample[],
): AttentionState | null => {
  if (samples.length === 0) {
    return null;
  }

  const awayRatio =
    samples.filter(sample => sample.attentionState === 'AWAY').length / samples.length;
  const wanderingRatio =
    samples.filter(sample => sample.attentionState === 'WANDERING').length / samples.length;
  const engagementScore = Math.round(mean(samples.map(sample => sample.engagementScore)));
  const lowEarDurationMs = durationForSamples(samples, sample => sample.lowEAR);

  if (awayRatio >= 0.5) {
    return 'AWAY';
  }
  if (lowEarDurationMs >= 1500) {
    return 'DROWSY';
  }
  if (wanderingRatio >= 0.4) {
    return 'WANDERING';
  }
  return engagementScore >= 75 ? 'FOCUSED' : 'WANDERING';
};

const attentionStateToRuntimeStatus = (
  state: AttentionState,
): AttentionRuntimeLabel => {
  switch (state) {
    case 'FOCUSED':
      return 'focused';
    case 'WANDERING':
      return 'unfocused';
    case 'DROWSY':
      return 'unfocused';
    case 'AWAY':
      return 'waiting';
  }
};

const toDisplayStatus = (
  runtimeStatus: AttentionRuntimeLabel,
  sample: AttentionFrameSample,
): AttentionDisplayStatus => {
  if (sample.pluginStatus === 'error' || runtimeStatus === 'error') {
    return 'error';
  }
  if (runtimeStatus === 'too_far') {
    return 'too_far';
  }
  if (!sample.facePresent || sample.reasonCodes.includes('NO_FACE')) {
    return 'no_face';
  }
  if (runtimeStatus === 'unstable') {
    return 'moving';
  }
  if (runtimeStatus === 'unfocused') {
    return 'distracted';
  }
  if (runtimeStatus === 'focused') {
    return 'focused';
  }
  return 'waiting';
};

export const useAttentionMonitor = (
  context: AttentionMonitorContext,
): AttentionMonitorState & {
  handleMediaPipeResult: (result: MediaPipeFaceResult) => SessionAttentionSample;
} => {
  const [latestSample, setLatestSample] =
    useState<SessionAttentionSample | null>(null);
  const [calibrationState, setCalibrationState] =
    useState<AttentionCalibrationState>(() => createInitialAttentionCalibration());
  const [isCalibrationReadyState, setIsCalibrationReadyState] = useState(false);
  const [runtimeStatus, setRuntimeStatus] =
    useState<AttentionRuntimeLabel>('waiting');
  const [displayStatus, setDisplayStatus] =
    useState<AttentionDisplayStatus>('waiting');
  const [inferenceSource, setInferenceSource] =
    useState<AttentionInferenceSource>('rule');
  const [modelPredictionLabel, setModelPredictionLabel] =
    useState<string | null>(null);
  const [modelUsedFeatureCount, setModelUsedFeatureCount] =
    useState<number | null>(null);
  const [sampleCount, setSampleCount] = useState(0);
  const [sessionBufferSampleCount, setSessionBufferSampleCount] = useState(0);
  const [sessionWindowCount, setSessionWindowCount] = useState(0);
  const [lowEarDurationMs, setLowEarDurationMs] = useState(0);
  const [windowAttentionState, setWindowAttentionState] =
    useState<AttentionState | null>(null);
  const calibrationRef = useRef(calibrationState);
  const previousSampleRef = useRef<AttentionFrameSample | undefined>(undefined);
  const recentSamplesRef = useRef<AttentionFrameSample[]>([]);
  const runtimeRef = useRef<AttentionRuntimeState>(createAttentionRuntimeState());
  const latestInferenceRef = useRef<AttentionInferenceSnapshot | null>(null);
  const lastMlPredictionRequestedAtRef = useRef(0);

  const handleMediaPipeResult = useCallback(
    (result: MediaPipeFaceResult) => {
      const capturedAtMs = Date.now();
      const rawSample = createAttentionFrameSample({
        result: {
          ...result,
          inputTimestampMs: result.inputTimestampMs ?? result.timestampMs,
          timestampMs: capturedAtMs,
        },
        previousSample: previousSampleRef.current,
        baselineEAR: calibrationRef.current.baselineEAR,
      });
      calibrationRef.current = updateAttentionCalibration(
        calibrationRef.current,
        rawSample,
      );
      const sample =
        rawSample.baselineEAR == null && calibrationRef.current.baselineEAR != null
          ? {
              ...rawSample,
              baselineEAR: calibrationRef.current.baselineEAR,
              earRatio:
                rawSample.avgEAR == null || calibrationRef.current.baselineEAR <= 0
                  ? null
                  : rawSample.avgEAR / calibrationRef.current.baselineEAR,
            }
          : rawSample;

      previousSampleRef.current = sample;
      recentSamplesRef.current = [...recentSamplesRef.current, sample].filter(
        item => sample.timestampMs - item.timestampMs <= WINDOW_MS,
      );

      const distanceState = stabilizeDistanceState(
        evaluateDistanceState(createDistanceMetrics(recentSamplesRef.current)),
        runtimeRef.current,
      );
      const nextWindowAttentionState =
        dominantWindowState(recentSamplesRef.current) ?? sample.attentionState;
      const nextLowEarDurationMs = Math.round(
        durationForSamples(recentSamplesRef.current, recentSample => recentSample.lowEAR),
      );
      const ruleRuntimeStatus =
        distanceState.level === 'far'
          ? 'too_far'
          : attentionStateToRuntimeStatus(nextWindowAttentionState);
      const activeInference = latestInferenceRef.current;
      const canUseMlInference =
        activeInference != null &&
        activeInference.source === 'ml' &&
        sample.timestampMs - activeInference.updatedAtMs <= ML_PREDICTION_INTERVAL_MS * 2 &&
        distanceState.level !== 'far';
      const nextRuntimeStatus = canUseMlInference
        ? activeInference.runtimeStatus
        : ruleRuntimeStatus;
      const nextWindowState = canUseMlInference
        ? activeInference.attentionState
        : nextWindowAttentionState;
      const nextDisplayStatus = toDisplayStatus(nextRuntimeStatus, sample);
      const sessionSample: SessionAttentionSample = {
        ...sample,
        areaId: context.areaId,
        displayStatus: nextDisplayStatus,
        gameId: context.gameId,
        inferenceSource: canUseMlInference ? 'ml' : 'rule',
        modelPredictionLabel: canUseMlInference
          ? activeInference.modelPrediction?.prediction ?? null
          : null,
        modelUsedFeatureCount: canUseMlInference
          ? activeInference.usedFeatureCount ?? null
          : null,
        runtimeStatus: nextRuntimeStatus,
        sessionId: context.sessionId,
        timestamp: new Date(sample.timestampMs).toISOString(),
      };

      if (
        isMlInferenceConfigured() &&
        recentSamplesRef.current.length >= 4 &&
        sample.timestampMs - lastMlPredictionRequestedAtRef.current >= ML_PREDICTION_INTERVAL_MS
      ) {
        lastMlPredictionRequestedAtRef.current = sample.timestampMs;
        const predictionWindow = [...recentSamplesRef.current];

        requestMlAttentionPrediction(createModelWindowMetrics(predictionWindow))
          .then((prediction) => {
            const predictedRuntimeStatus =
              runtimeStatusFromMlPrediction(prediction.prediction);
            const nextInference: AttentionInferenceSnapshot = {
              attentionState: attentionStateFromRuntimeStatus(predictedRuntimeStatus),
              modelPrediction: prediction,
              runtimeStatus: predictedRuntimeStatus,
              source: 'ml',
              updatedAtMs: Date.now(),
              usedFeatureCount: prediction.used_feature_count,
            };

            latestInferenceRef.current = nextInference;
            setInferenceSource('ml');
            setModelPredictionLabel(prediction.prediction);
            setModelUsedFeatureCount(prediction.used_feature_count ?? null);
            setRuntimeStatus(predictedRuntimeStatus);
          })
          .catch((error: unknown) => {
            latestInferenceRef.current = {
              attentionState: nextWindowAttentionState,
              error: error instanceof Error ? error.message : String(error),
              runtimeStatus: ruleRuntimeStatus,
              source: 'offline',
              updatedAtMs: Date.now(),
            };
            setInferenceSource('offline');
          });
      }

      appendAttentionSample(sessionSample);
      const bufferSnapshot = getAttentionBufferDebugSnapshot();
      setLatestSample(sessionSample);
      setCalibrationState(calibrationRef.current);
      setIsCalibrationReadyState(
        isAttentionCalibrationReady(calibrationRef.current, sample.timestampMs),
      );
      setRuntimeStatus(nextRuntimeStatus);
      setDisplayStatus(nextDisplayStatus);
      setInferenceSource(canUseMlInference ? 'ml' : latestInferenceRef.current?.source ?? 'rule');
      setSampleCount(count => count + 1);
      setSessionBufferSampleCount(bufferSnapshot.sampleCount);
      setSessionWindowCount(bufferSnapshot.windowCount);
      setLowEarDurationMs(nextLowEarDurationMs);
      setWindowAttentionState(nextWindowState);

      return sessionSample;
    },
    [context.areaId, context.gameId, context.sessionId],
  );

  return {
    calibrationState,
    displayStatus,
    handleMediaPipeResult,
    inferenceSource,
    isCalibrationReady: isCalibrationReadyState,
    latestSample,
    lowEarDurationMs,
    modelPredictionLabel,
    modelUsedFeatureCount,
    runtimeStatus,
    sampleCount,
    sessionBufferSampleCount,
    sessionWindowCount,
    windowAttentionState,
  };
};
