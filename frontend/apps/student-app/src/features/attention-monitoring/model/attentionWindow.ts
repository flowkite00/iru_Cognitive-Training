import type {
  AttentionFrameSample,
  AttentionReviewReasonCode,
  AttentionState,
  AttentionSummaryPayload,
  AttentionSummaryScope,
  AttentionWindowContext,
  AttentionWindowPayload,
} from './types';
import { toBackendTimestamp } from '../../session-flow/model/resultTiming';

export const ATTENTION_SCORING_VERSION = 'camera-engagement-v1';
export const ATTENTION_MODEL_VERSION = 'mediapipe-face-landmarker-v1';

const average = (values: number[]): number | null => {
  if (values.length === 0) {
    return null;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
};

const round = (value: number, digits = 3): number => {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
};

const scoreAverage = (values: number[]): number =>
  Math.round(average(values) ?? 0);

const ratio = (count: number, total: number): number =>
  total === 0 ? 0 : round(count / total, 4);

const durationForSamples = (
  samples: AttentionFrameSample[],
  predicate: (sample: AttentionFrameSample) => boolean,
  fallbackStepMs: number,
): number =>
  samples.reduce((total, sample, index) => {
    if (!predicate(sample)) {
      return total;
    }

    const next = samples[index + 1];
    const step = next
      ? Math.max(1, next.timestampMs - sample.timestampMs)
      : fallbackStepMs;
    return total + step;
  }, 0);

const dominantState = (
  states: AttentionState[],
  engagementScore: number,
  {
    gazeCenterRatio,
    headPoseAwayDurationMs,
    lowEarDurationMs,
    windowMs,
  }: {
    gazeCenterRatio: number;
    headPoseAwayDurationMs: number;
    lowEarDurationMs: number;
    windowMs: number;
  },
): AttentionState => {
  const counts = states.reduce(
    (acc, state) => ({
      ...acc,
      [state]: acc[state] + 1,
    }),
    { FOCUSED: 0, WANDERING: 0, DROWSY: 0, AWAY: 0 },
  );
  const sampleCount = Math.max(states.length, 1);
  const awayRatio = counts.AWAY / sampleCount;
  const drowsyRatio = counts.DROWSY / sampleCount;
  const wanderingRatio = counts.WANDERING / sampleCount;
  const sustainedDrowsyMs = Math.min(1500, Math.max(500, windowMs * 0.5));

  if (awayRatio >= 0.5) {
    return 'AWAY';
  }
  if (drowsyRatio >= 0.5 || lowEarDurationMs >= sustainedDrowsyMs) {
    return 'DROWSY';
  }
  if (
    wanderingRatio >= 0.4 ||
    gazeCenterRatio < 0.6 ||
    headPoseAwayDurationMs >= Math.min(1000, Math.max(500, windowMs * 0.5))
  ) {
    return 'WANDERING';
  }
  return engagementScore >= 75 ? 'FOCUSED' : 'WANDERING';
};

const reviewReasonCodesFromWindow = (
  payload: Pick<
    AttentionWindowPayload,
    | 'attention_state'
    | 'face_detected_ratio'
    | 'head_pose_away_duration_ms'
    | 'low_ear_duration_ms'
    | 'gaze_center_ratio'
    | 'reason_codes'
  >,
): AttentionReviewReasonCode[] => {
  const reasons: AttentionReviewReasonCode[] = [];

  if (payload.face_detected_ratio < 0.5) {
    reasons.push('LOW_FACE_DETECTION');
  }
  if (payload.attention_state === 'DROWSY' || payload.low_ear_duration_ms >= 1500) {
    reasons.push('SUSTAINED_DROWSY');
  }
  if (
    payload.attention_state === 'WANDERING' ||
    payload.gaze_center_ratio < 0.6 ||
    payload.head_pose_away_duration_ms >= 1000
  ) {
    reasons.push('SUSTAINED_WANDERING');
  }
  if (payload.attention_state === 'AWAY') {
    reasons.push('HIGH_AWAY_RATIO');
  }
  if (payload.reason_codes.includes('MODEL_UNAVAILABLE')) {
    reasons.push('MODEL_UNAVAILABLE');
  }
  if (payload.reason_codes.includes('CAMERA_UNAVAILABLE')) {
    reasons.push('CAMERA_UNAVAILABLE');
  }

  return Array.from(new Set(reasons));
};

export const createAttentionWindowPayload = (
  samples: AttentionFrameSample[],
  context: AttentionWindowContext,
): AttentionWindowPayload | null => {
  if (samples.length === 0) {
    return null;
  }

  const sortedSamples = [...samples].sort((a, b) => a.timestampMs - b.timestampMs);
  const first = sortedSamples[0];
  const last = sortedSamples[sortedSamples.length - 1];
  const windowMs = Math.max(1, last.timestampMs - first.timestampMs);
  const fallbackStepMs = Math.max(1, windowMs / sortedSamples.length);
  const avgEAR = average(
    sortedSamples
      .map(sample => sample.avgEAR)
      .filter((value): value is number => value != null),
  );
  const smoothedEAR = average(
    sortedSamples
      .map(sample => sample.smoothedEAR)
      .filter((value): value is number => value != null),
  );
  const baselineEAR = average(
    sortedSamples
      .map(sample => sample.baselineEAR)
      .filter((value): value is number => value != null),
  );
  const earRatio =
    avgEAR != null && baselineEAR != null && baselineEAR > 0
      ? avgEAR / baselineEAR
      : null;
  const avgGazeDeviation = average(
    sortedSamples
      .map(sample => sample.gazeDeviation)
      .filter((value): value is number => value != null),
  );
  const faceDetectedRatio = ratio(
    sortedSamples.filter(sample => sample.facePresent).length,
    sortedSamples.length,
  );
  const gazeCenterRatio = ratio(
    sortedSamples.filter(sample => sample.gazeCentered).length,
    sortedSamples.length,
  );
  const lowEarDurationMs = Math.round(
    durationForSamples(sortedSamples, sample => sample.lowEAR, fallbackStepMs),
  );
  const headPoseAwayDurationMs = Math.round(
    durationForSamples(sortedSamples, sample => sample.headAway, fallbackStepMs),
  );
  const eyeOpenScore = scoreAverage(sortedSamples.map(sample => sample.eyeOpenScore));
  const gazeCenterScore = scoreAverage(sortedSamples.map(sample => sample.gazeCenterScore));
  const facePresentScore = scoreAverage(sortedSamples.map(sample => sample.faceDetectedScore));
  const inputQualityScore = scoreAverage(sortedSamples.map(sample => sample.inputQualityScore));
  const engagementScore = Math.round(
    eyeOpenScore * 0.35 +
      gazeCenterScore * 0.35 +
      facePresentScore * 0.15 +
      inputQualityScore * 0.15,
  );
  const avgBlurScore = average(
    sortedSamples.map(sample => sample.blurScore).filter((value): value is number => value != null),
  );
  const avgOpticalFlowMean = average(
    sortedSamples.map(sample => sample.opticalFlowMean).filter((value): value is number => value != null),
  );
  const avgLandmarkJitterScore = average(
    sortedSamples.map(sample => sample.landmarkJitterScore).filter((value): value is number => value != null),
  );
  const avgBrightnessMean = average(
    sortedSamples.map(sample => sample.brightnessMean).filter((value): value is number => value != null),
  );
  const avgBrightnessStd = average(
    sortedSamples.map(sample => sample.brightnessStd).filter((value): value is number => value != null),
  );
  const avgOcclusionScore = average(
    sortedSamples.map(sample => sample.occlusionScore).filter((value): value is number => value != null),
  );
  const reasonCodes = Array.from(
    new Set(sortedSamples.flatMap(sample => sample.reasonCodes)),
  );
  const payload: AttentionWindowPayload = {
    training_session_id: context.trainingSessionId,
    session_game_id: context.sessionGameId ?? null,
    problem_result_id: context.problemResultId ?? null,
    child_id: context.childId,
    domain_id: context.domainId ?? null,
    game_id: context.gameId ?? null,
    difficulty_level: context.difficultyLevel ?? null,
    window_started_at: toBackendTimestamp(first.timestampMs),
    window_ended_at: toBackendTimestamp(last.timestampMs),
    window_ms: Math.round(windowMs),
    sample_count: sortedSamples.length,
    avg_ear: avgEAR == null ? null : round(avgEAR, 4),
    smoothed_ear: smoothedEAR == null ? null : round(smoothedEAR, 4),
    baseline_ear: baselineEAR == null ? null : round(baselineEAR, 4),
    ear_ratio: earRatio == null ? null : round(earRatio, 4),
    avg_gaze_deviation: avgGazeDeviation == null ? null : round(avgGazeDeviation, 4),
    gaze_center_ratio: gazeCenterRatio,
    face_detected_ratio: faceDetectedRatio,
    low_ear_duration_ms: lowEarDurationMs,
    head_pose_away_duration_ms: headPoseAwayDurationMs,
    avg_input_quality_score: inputQualityScore,
    avg_blur_score: avgBlurScore == null ? null : round(avgBlurScore, 4),
    avg_optical_flow_mean:
      avgOpticalFlowMean == null ? null : round(avgOpticalFlowMean, 4),
    avg_landmark_jitter_score:
      avgLandmarkJitterScore == null ? null : round(avgLandmarkJitterScore, 4),
    avg_brightness_mean: avgBrightnessMean == null ? null : round(avgBrightnessMean, 4),
    avg_brightness_std: avgBrightnessStd == null ? null : round(avgBrightnessStd, 4),
    avg_occlusion_score: avgOcclusionScore == null ? null : round(avgOcclusionScore, 4),
    eye_open_score: eyeOpenScore,
    gaze_center_score: gazeCenterScore,
    face_present_score: facePresentScore,
    engagement_score: engagementScore,
    attention_state: dominantState(
      sortedSamples.map(sample => sample.attentionState),
      engagementScore,
      {
        gazeCenterRatio,
        headPoseAwayDurationMs,
        lowEarDurationMs,
        windowMs,
      },
    ),
    reason_codes: reasonCodes,
    scoring_version: ATTENTION_SCORING_VERSION,
    model_version: ATTENTION_MODEL_VERSION,
    created_at: toBackendTimestamp(Date.now()),
  };

  return payload;
};

export const getWindowReviewReasonCodes = (
  window: AttentionWindowPayload,
): AttentionReviewReasonCode[] => reviewReasonCodesFromWindow(window);

export const createAttentionSummaryPayload = (
  windows: AttentionWindowPayload[],
  scope: AttentionSummaryScope,
  context: AttentionWindowContext,
): AttentionSummaryPayload | null => {
  if (windows.length === 0) {
    return null;
  }

  const focused = windows.filter(window => window.attention_state === 'FOCUSED').length;
  const wandering = windows.filter(window => window.attention_state === 'WANDERING').length;
  const drowsy = windows.filter(window => window.attention_state === 'DROWSY').length;
  const away = windows.filter(window => window.attention_state === 'AWAY').length;
  const reasonCodes = Array.from(
    new Set(windows.flatMap(window => reviewReasonCodesFromWindow(window))),
  );

  return {
    training_session_id: context.trainingSessionId,
    session_game_id: context.sessionGameId ?? null,
    problem_result_id: context.problemResultId ?? null,
    child_id: context.childId,
    domain_id: context.domainId ?? null,
    game_id: context.gameId ?? null,
    difficulty_level: context.difficultyLevel ?? null,
    scope_type: scope,
    scope_id:
      scope === 'SESSION'
        ? context.trainingSessionId
        : scope === 'GAME'
          ? context.sessionGameId ?? context.gameId ?? null
          : context.problemResultId ?? null,
    window_count: windows.length,
    avg_engagement_score: scoreAverage(windows.map(window => window.engagement_score)),
    focused_ratio: ratio(focused, windows.length),
    wandering_ratio: ratio(wandering, windows.length),
    drowsy_ratio: ratio(drowsy, windows.length),
    away_ratio: ratio(away, windows.length),
    avg_eye_open_score: scoreAverage(windows.map(window => window.eye_open_score)),
    avg_gaze_center_score: scoreAverage(windows.map(window => window.gaze_center_score)),
    avg_face_present_score: scoreAverage(windows.map(window => window.face_present_score)),
    max_away_duration_ms: Math.max(...windows.map(window => window.head_pose_away_duration_ms), 0),
    total_away_duration_ms: windows.reduce(
      (sum, window) =>
        sum +
        (window.attention_state === 'AWAY'
          ? window.window_ms
          : window.head_pose_away_duration_ms),
      0,
    ),
    calibration_ear: average(
      windows
        .map(window => window.baseline_ear)
        .filter((value): value is number => value != null),
    ),
    calibration_gaze_dev: average(
      windows
        .map(window => window.avg_gaze_deviation)
        .filter((value): value is number => value != null),
    ),
    reason_codes: reasonCodes,
    scoring_version: ATTENTION_SCORING_VERSION,
    model_version: ATTENTION_MODEL_VERSION,
    created_at: toBackendTimestamp(Date.now()),
  };
};
