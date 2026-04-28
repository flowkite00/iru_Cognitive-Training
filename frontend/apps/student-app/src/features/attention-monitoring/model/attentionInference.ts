import {
  ATTENTION_RUNTIME_CONFIG,
  type AttentionRuntimeLabel,
  type WindowMetrics,
} from './attentionRuntimeModel';
import type {
  AttentionFrameSample,
  AttentionState,
} from './types';

export type AttentionInferenceSource = 'rule' | 'ml' | 'offline';

export type AttentionMlPrediction = {
  prediction: 'focused' | 'unstable' | 'unfocused';
  probabilities?: {
    focused_gate?: number;
    unstable_given_not_focused?: number;
    unfocused_given_not_focused?: number;
  };
  used_feature_count?: number;
  model_profile?: string;
  model_display_name?: string;
};

export type AttentionInferenceSnapshot = {
  attentionState: AttentionState;
  error?: string;
  modelPrediction?: AttentionMlPrediction;
  runtimeStatus: AttentionRuntimeLabel;
  source: AttentionInferenceSource;
  updatedAtMs: number;
  usedFeatureCount?: number;
};

const ML_API_URL = process.env.EXPO_PUBLIC_ATTENTION_ML_API_URL?.replace(/\/$/, '') ?? '';

const average = (values: number[]): number | null =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;

const std = (values: number[]): number | null => {
  if (values.length <= 1) return values.length === 1 ? 0 : null;
  const avg = average(values);
  if (avg == null) return null;
  const variance =
    values.reduce((sum, value) => sum + (value - avg) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
};

const median = (values: number[]): number | null => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
};

const round = (value: number | null, digits = 4): number | null => {
  if (value == null || !Number.isFinite(value)) return null;
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
};

const numericValues = (
  samples: AttentionFrameSample[],
  selector: (sample: AttentionFrameSample) => number | null | undefined,
): number[] =>
  samples
    .map(selector)
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value));

const addStats = (
  metrics: WindowMetrics,
  key: string,
  values: number[],
  totalCount: number,
) => {
  metrics[`${key}_mean`] = round(average(values));
  metrics[`${key}_std`] = round(std(values));
  metrics[`${key}_min`] = values.length ? round(Math.min(...values)) : null;
  metrics[`${key}_max`] = values.length ? round(Math.max(...values)) : null;
  metrics[`${key}_median`] = round(median(values));
  metrics[`${key}_missing_ratio`] = round(totalCount === 0 ? 1 : 1 - values.length / totalCount);
};

export const createModelWindowMetrics = (
  samples: AttentionFrameSample[],
): WindowMetrics => {
  const sortedSamples = [...samples].sort((a, b) => a.timestampMs - b.timestampMs);
  const first = sortedSamples[0];
  const last = sortedSamples[sortedSamples.length - 1];
  const metrics: WindowMetrics = {
    window_sample_count: sortedSamples.length,
    window_span_ms:
      first == null || last == null ? null : Math.max(1, last.timestampMs - first.timestampMs),
  };
  const totalCount = sortedSamples.length;

  if (totalCount === 0) {
    return metrics;
  }

  const timestampSteps = sortedSamples.slice(1).map((sample, index) =>
    Math.max(1, sample.timestampMs - sortedSamples[index].timestampMs),
  );

  addStats(metrics, 'timestamp_step', timestampSteps, Math.max(1, totalCount - 1));
  addStats(metrics, 'facePresent', sortedSamples.map(sample => (sample.facePresent ? 1 : 0)), totalCount);
  addStats(metrics, 'faceCount', numericValues(sortedSamples, sample => sample.faceCount), totalCount);
  addStats(metrics, 'selectedFaceArea', numericValues(sortedSamples, sample => sample.selectedFaceArea), totalCount);
  addStats(metrics, 'landmarksCount', numericValues(sortedSamples, sample => sample.landmarksCount), totalCount);
  addStats(metrics, 'confidence', numericValues(sortedSamples, sample => sample.confidence), totalCount);
  addStats(metrics, 'avgEAR', numericValues(sortedSamples, sample => sample.avgEAR), totalCount);
  addStats(metrics, 'earRatio', numericValues(sortedSamples, sample => sample.earRatio), totalCount);
  addStats(metrics, 'gazeDeviation', numericValues(sortedSamples, sample => sample.gazeDeviation), totalCount);
  addStats(metrics, 'brightness', numericValues(sortedSamples, sample => sample.brightnessMean), totalCount);
  addStats(metrics, 'frameMotion', numericValues(sortedSamples, sample => sample.opticalFlowMean ?? sample.landmarkJitterScore), totalCount);
  addStats(metrics, 'fps', timestampSteps.map(step => 1000 / step), Math.max(1, totalCount - 1));
  addStats(metrics, 'calibrationComplete', sortedSamples.map(sample => (sample.baselineEAR == null ? 0 : 1)), totalCount);
  addStats(metrics, 'headPose_pitch', numericValues(sortedSamples, sample => sample.headPose.pitch), totalCount);
  addStats(metrics, 'headPose_yaw', numericValues(sortedSamples, sample => sample.headPose.yaw), totalCount);
  addStats(metrics, 'headPose_roll', numericValues(sortedSamples, sample => sample.headPose.roll), totalCount);
  addStats(metrics, 'baseline_ear', numericValues(sortedSamples, sample => sample.baselineEAR), totalCount);
  addStats(metrics, 'inputQualityScore', numericValues(sortedSamples, sample => sample.inputQualityScore), totalCount);
  addStats(metrics, 'eyeOpenScore', numericValues(sortedSamples, sample => sample.eyeOpenScore), totalCount);
  addStats(metrics, 'gazeCenterScore', numericValues(sortedSamples, sample => sample.gazeCenterScore), totalCount);
  addStats(metrics, 'headStableScore', numericValues(sortedSamples, sample => sample.headStableScore), totalCount);
  addStats(metrics, 'motionStableScore', numericValues(sortedSamples, sample => sample.motionStableScore), totalCount);
  addStats(metrics, 'faceCenteredScore', numericValues(sortedSamples, sample => sample.faceCenteredScore), totalCount);
  addStats(metrics, 'faceDetectedScore', numericValues(sortedSamples, sample => sample.faceDetectedScore), totalCount);

  const withBaselineEar = sortedSamples.filter(
    sample => sample.avgEAR != null && sample.baselineEAR != null,
  );
  addStats(
    metrics,
    'ear_delta_from_baseline',
    withBaselineEar.map(sample => (sample.avgEAR ?? 0) - (sample.baselineEAR ?? 0)),
    totalCount,
  );

  const headMagnitude = sortedSamples
    .map((sample) => {
      const pitch = sample.headPose.pitch;
      const yaw = sample.headPose.yaw;
      const roll = sample.headPose.roll;
      if (pitch == null || yaw == null || roll == null) return null;
      return Math.sqrt(pitch ** 2 + yaw ** 2 + roll ** 2);
    })
    .filter((value): value is number => value != null && Number.isFinite(value));
  addStats(metrics, 'head_pose_magnitude', headMagnitude, totalCount);

  return metrics;
};

export const isMlInferenceConfigured = (): boolean => ML_API_URL.length > 0;

export const requestMlAttentionPrediction = async (
  metrics: WindowMetrics,
): Promise<AttentionMlPrediction> => {
  if (!isMlInferenceConfigured()) {
    throw new Error('EXPO_PUBLIC_ATTENTION_ML_API_URL is not configured.');
  }

  const response = await fetch(`${ML_API_URL}/predict-window`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      ...metrics,
      model_profile: ATTENTION_RUNTIME_CONFIG.modelProfile,
    }),
  });

  if (!response.ok) {
    throw new Error(`ML prediction failed with status ${response.status}`);
  }

  return response.json() as Promise<AttentionMlPrediction>;
};

export const runtimeStatusFromMlPrediction = (
  prediction: AttentionMlPrediction['prediction'],
): AttentionRuntimeLabel => {
  switch (prediction) {
    case 'focused':
      return 'focused';
    case 'unstable':
      return 'unstable';
    case 'unfocused':
      return 'unfocused';
  }
};

export const attentionStateFromRuntimeStatus = (
  status: AttentionRuntimeLabel,
): AttentionState => {
  switch (status) {
    case 'focused':
      return 'FOCUSED';
    case 'unstable':
      return 'WANDERING';
    case 'unfocused':
    case 'too_far':
    case 'offline':
    case 'error':
    case 'waiting':
      return 'WANDERING';
  }
};
