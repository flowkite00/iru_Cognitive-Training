export type AttentionRuntimeLabel =
  | 'focused'
  | 'unstable'
  | 'unfocused'
  | 'waiting'
  | 'offline'
  | 'too_far'
  | 'error';

export type WindowMetrics = Record<string, number | null | undefined>;

export type TwoStagePrediction = {
  prediction?: string;
  probabilities?: {
    focused_gate?: number;
    unstable_given_not_focused?: number;
    unfocused_given_not_focused?: number;
  };
};

export type AttentionRuntimeConfig = {
  modelProfile: 'safe' | 'balanced' | 'relaxed' | 'aggressive';
  modelThreshold: number;
  calibrationMs: number;
  calibrationMinAcceptedSamples: number;
  tooFarFaceAreaThreshold: number;
  tooFarFaceAreaWarnThreshold: number;
  tooFarQualityThreshold: number;
  cannotJudgeFacePresentThreshold: number;
  cannotJudgeFaceCenterThreshold: number;
  cannotJudgeFaceDetectedThreshold: number;
  cannotJudgeEnterWindows: number;
  cannotJudgeExitWindows: number;
  predictionHistoryLimit: number;
  enterFocusedThreshold: number;
  holdFocusedThreshold: number;
  unstableThreshold: number;
  minStateHoldMs: number;
  unstableHoldMs: number;
  unfocusedHoldMs: number;
  focusedToUnstableStreak: number;
  focusedToUnfocusedStreak: number;
  unstableToFocusedStreak: number;
  unfocusedToFocusedStreak: number;
  recoverFocusedThreshold: number;
  unfocusedDecisionThreshold: number;
  focusedRiseAlpha: number;
  focusedFallAlpha: number;
  featureBlurDefaultScore: number;
  featureBlurGoodScore: number;
  featureOpticalFlowHigh: number;
  featureBrightnessStdHigh: number;
  featureMotionDeltaHigh: number;
};

type RunningStat = {
  mean: number | null;
  m2: number;
  count: number;
};

export type CalibrationState = {
  baselineEAR: number | null;
  calibrationGazeDeviation: number | null;
  baselineYaw: number | null;
  baselinePitch: number | null;
  baselineRoll: number | null;
  baselineFaceCenterScore: number | null;
  baselineFaceBoxArea: number | null;
  baselineMotion: number | null;
  baselineBrightness: number | null;
  earStats: RunningStat;
  gazeStats: RunningStat;
  yawStats: RunningStat;
  pitchStats: RunningStat;
  rollStats: RunningStat;
  acceptedSamples: number;
  startedAtMs: number | null;
  updatedAtMs: number | null;
};

export type PredictionHistoryEntry = {
  rawPrediction: string;
  focusedGate: number;
  rawFocusedGate: number;
  unstableGivenNotFocused: number;
  unfocusedGivenNotFocused: number;
  timestampMs: number;
};

export type AttentionRuntimeState = {
  stabilizedPrediction: AttentionRuntimeLabel;
  predictionHistory: PredictionHistoryEntry[];
  lastStabilizedAtMs: number;
  smoothedFocusedGate: number | null;
  inputGateActive: boolean;
  inputGateBadStreak: number;
  inputGateGoodStreak: number;
};

export type DistanceEvaluation = {
  level: 'good' | 'warn' | 'far';
  message: string;
  reasons: string[];
  face_area_mean: number;
  input_quality_mean: number;
  face_detected_mean: number;
  face_present_mean: number;
  face_centered_mean: number;
  gated?: boolean;
  bad_streak?: number;
  good_streak?: number;
};

export type NotFocusedSubtype = {
  prediction: 'unstable' | 'unfocused';
  reason: Record<string, number | boolean>;
};

export type StabilizedAttentionResult = {
  stabilized_prediction: AttentionRuntimeLabel;
  smoothing: Record<string, number | boolean | string>;
};

export const ATTENTION_RUNTIME_RELAXED_CONFIG: AttentionRuntimeConfig = {
  modelProfile: 'relaxed',
  modelThreshold: 0.6,
  calibrationMs: 6000,
  calibrationMinAcceptedSamples: 45,
  tooFarFaceAreaThreshold: 0.018,
  tooFarFaceAreaWarnThreshold: 0.026,
  tooFarQualityThreshold: 52,
  cannotJudgeFacePresentThreshold: 0.65,
  cannotJudgeFaceCenterThreshold: 35,
  cannotJudgeFaceDetectedThreshold: 45,
  cannotJudgeEnterWindows: 2,
  cannotJudgeExitWindows: 2,
  predictionHistoryLimit: 8,
  enterFocusedThreshold: 0.62,
  holdFocusedThreshold: 0.48,
  unstableThreshold: 0.62,
  minStateHoldMs: 2600,
  unstableHoldMs: 500,
  unfocusedHoldMs: 1000,
  focusedToUnstableStreak: 4,
  focusedToUnfocusedStreak: 4,
  unstableToFocusedStreak: 1,
  unfocusedToFocusedStreak: 1,
  recoverFocusedThreshold: 0.44,
  unfocusedDecisionThreshold: 2.15,
  focusedRiseAlpha: 0.86,
  focusedFallAlpha: 0.1,
  featureBlurDefaultScore: 0.8,
  featureBlurGoodScore: 120,
  featureOpticalFlowHigh: 0.08,
  featureBrightnessStdHigh: 0.18,
  featureMotionDeltaHigh: 0.2,
};

export const ATTENTION_RUNTIME_CONFIG = ATTENTION_RUNTIME_RELAXED_CONFIG;

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));
const clamp01 = (value: number): number => clamp(value, 0, 1);
const round = (value: number, digits = 4): number => {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
};
const roundNullable = (value: number | null, digits = 4): number | null =>
  value == null ? null : round(value, digits);
const getMetric = (payload: WindowMetrics, key: string, fallback = 0): number => {
  const value = Number(payload?.[key]);
  return Number.isFinite(value) ? value : fallback;
};
const createRunningStat = (): RunningStat => ({ mean: null, m2: 0, count: 0 });
const runningStatStd = (stat: RunningStat): number =>
  stat.count > 1 ? Math.sqrt(stat.m2 / (stat.count - 1)) : 0;
const updateRunningStat = (stat: RunningStat, value: number | null | undefined): void => {
  if (!Number.isFinite(value)) return;
  stat.count += 1;
  if (stat.mean == null) {
    stat.mean = value as number;
    stat.m2 = 0;
    return;
  }
  const delta = (value as number) - stat.mean;
  stat.mean += delta / stat.count;
  const delta2 = (value as number) - stat.mean;
  stat.m2 += delta * delta2;
};
const average = (values: number[]): number =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
const countRecentRaw = (history: PredictionHistoryEntry[], label: string, recent = 3): number =>
  history.slice(-recent).filter(entry => entry.rawPrediction === label).length;
const countConsecutiveRawFromEnd = (history: PredictionHistoryEntry[], label: string): number => {
  let count = 0;
  for (let index = history.length - 1; index >= 0; index -= 1) {
    if (history[index]?.rawPrediction !== label) break;
    count += 1;
  }
  return count;
};

export const createCalibrationState = (): CalibrationState => ({
  baselineEAR: null,
  calibrationGazeDeviation: null,
  baselineYaw: null,
  baselinePitch: null,
  baselineRoll: null,
  baselineFaceCenterScore: null,
  baselineFaceBoxArea: null,
  baselineMotion: null,
  baselineBrightness: null,
  earStats: createRunningStat(),
  gazeStats: createRunningStat(),
  yawStats: createRunningStat(),
  pitchStats: createRunningStat(),
  rollStats: createRunningStat(),
  acceptedSamples: 0,
  startedAtMs: null,
  updatedAtMs: null,
});

export const createAttentionRuntimeState = (): AttentionRuntimeState => ({
  stabilizedPrediction: 'waiting',
  predictionHistory: [],
  lastStabilizedAtMs: 0,
  smoothedFocusedGate: null,
  inputGateActive: false,
  inputGateBadStreak: 0,
  inputGateGoodStreak: 0,
});

export const updateCalibrationState = (
  calibration: CalibrationState,
  sample: {
    timestampMs?: number;
    facePresent: boolean;
    avgEAR: number | null;
    gazeDeviation: number | null;
    faceDetectedScore: number;
    headPose_yaw: number;
    headPose_pitch: number;
    headPose_roll: number;
    faceCenteredScore: number;
    selectedFaceArea: number;
    frameMotion: number;
    brightness: number;
  },
): CalibrationState => {
  const canUse =
    sample.facePresent &&
    sample.avgEAR != null &&
    sample.avgEAR >= 0.18 &&
    sample.gazeDeviation != null &&
    sample.gazeDeviation <= 0.4 &&
    sample.faceDetectedScore >= 80;

  if (!canUse || calibration.acceptedSamples >= 150) {
    return calibration;
  }

  const acceptedSamples = calibration.acceptedSamples + 1;
  const weight = acceptedSamples === 1 ? 1 : 1 / acceptedSamples;
  const blend = (current: number | null, incoming: number | null): number | null =>
    current == null ? incoming : incoming == null ? current : current * (1 - weight) + incoming * weight;

  updateRunningStat(calibration.earStats, sample.avgEAR);
  updateRunningStat(calibration.gazeStats, sample.gazeDeviation);
  updateRunningStat(calibration.yawStats, sample.headPose_yaw);
  updateRunningStat(calibration.pitchStats, sample.headPose_pitch);
  updateRunningStat(calibration.rollStats, sample.headPose_roll);

  return {
    ...calibration,
    acceptedSamples,
    baselineEAR: roundNullable(blend(calibration.baselineEAR, sample.avgEAR), 4),
    calibrationGazeDeviation: roundNullable(
      blend(calibration.calibrationGazeDeviation, sample.gazeDeviation),
      4,
    ),
    baselineYaw: roundNullable(blend(calibration.baselineYaw, sample.headPose_yaw), 4),
    baselinePitch: roundNullable(blend(calibration.baselinePitch, sample.headPose_pitch), 4),
    baselineRoll: roundNullable(blend(calibration.baselineRoll, sample.headPose_roll), 4),
    baselineFaceCenterScore: roundNullable(
      blend(calibration.baselineFaceCenterScore, sample.faceCenteredScore),
      4,
    ),
    baselineFaceBoxArea: roundNullable(
      blend(calibration.baselineFaceBoxArea, sample.selectedFaceArea),
      4,
    ),
    baselineMotion: roundNullable(blend(calibration.baselineMotion, sample.frameMotion), 4),
    baselineBrightness: roundNullable(
      blend(calibration.baselineBrightness, sample.brightness),
      4,
    ),
    startedAtMs: calibration.startedAtMs ?? sample.timestampMs ?? Date.now(),
    updatedAtMs: sample.timestampMs ?? Date.now(),
  };
};

export const isCalibrationReady = (
  calibrationStartedAtMs: number | null,
  calibration: CalibrationState,
  nowMs: number,
  config: AttentionRuntimeConfig = ATTENTION_RUNTIME_CONFIG,
): boolean =>
  calibrationStartedAtMs != null &&
  nowMs - calibrationStartedAtMs >= config.calibrationMs &&
  calibration.acceptedSamples >= config.calibrationMinAcceptedSamples;

export const evaluateDistanceState = (
  payload: WindowMetrics,
  config: AttentionRuntimeConfig = ATTENTION_RUNTIME_CONFIG,
): DistanceEvaluation => {
  const faceArea = getMetric(payload, 'selectedFaceArea_mean', 0);
  const quality = getMetric(payload, 'inputQualityScore_mean', 0);
  const faceDetected = getMetric(payload, 'faceDetectedScore_mean', 0);
  const facePresent = getMetric(payload, 'facePresent_mean', 0);
  const faceCentered = getMetric(payload, 'faceCenteredScore_mean', 0);
  const reasons: string[] = [];

  if (faceArea < config.tooFarFaceAreaThreshold) reasons.push('face_too_small');
  if (quality < config.tooFarQualityThreshold) reasons.push('low_quality');
  if (faceDetected < config.cannotJudgeFaceDetectedThreshold) {
    reasons.push('low_face_detection');
  }
  if (facePresent < config.cannotJudgeFacePresentThreshold) {
    reasons.push('face_not_stable');
  }
  if (faceCentered < config.cannotJudgeFaceCenterThreshold) {
    reasons.push('bad_framing');
  }

  if (reasons.length > 0) {
    return {
      level: 'far',
      message: '판단 보류: 얼굴이 너무 멀거나 입력 품질이 낮습니다.',
      reasons,
      face_area_mean: round(faceArea, 4),
      input_quality_mean: round(quality, 4),
      face_detected_mean: round(faceDetected, 4),
      face_present_mean: round(facePresent, 4),
      face_centered_mean: round(faceCentered, 4),
    };
  }

  const warnReasons: string[] = [];
  if (faceArea < config.tooFarFaceAreaWarnThreshold) {
    warnReasons.push('face_borderline_small');
  }
  if (quality < 65) warnReasons.push('quality_borderline');
  if (faceDetected < 70) warnReasons.push('face_detection_borderline');
  if (facePresent < 0.85) warnReasons.push('face_stability_borderline');
  if (faceCentered < 55) warnReasons.push('framing_borderline');

  if (warnReasons.length > 0) {
    return {
      level: 'warn',
      message: '조금 멀거나 품질이 경계 상태입니다.',
      reasons: warnReasons,
      face_area_mean: round(faceArea, 4),
      input_quality_mean: round(quality, 4),
      face_detected_mean: round(faceDetected, 4),
      face_present_mean: round(facePresent, 4),
      face_centered_mean: round(faceCentered, 4),
    };
  }

  return {
    level: 'good',
    message: '얼굴 크기와 입력 품질이 안정적입니다.',
    reasons: [],
    face_area_mean: round(faceArea, 4),
    input_quality_mean: round(quality, 4),
    face_detected_mean: round(faceDetected, 4),
    face_present_mean: round(facePresent, 4),
    face_centered_mean: round(faceCentered, 4),
  };
};

export const stabilizeDistanceState = (
  rawState: DistanceEvaluation,
  runtime: AttentionRuntimeState,
  config: AttentionRuntimeConfig = ATTENTION_RUNTIME_CONFIG,
): DistanceEvaluation => {
  const isBad = rawState.level === 'far';
  const isGoodEnoughToRecover = rawState.level === 'good' || rawState.level === 'warn';

  runtime.inputGateBadStreak = isBad ? runtime.inputGateBadStreak + 1 : 0;
  runtime.inputGateGoodStreak = isGoodEnoughToRecover
    ? runtime.inputGateGoodStreak + 1
    : 0;

  if (!runtime.inputGateActive && runtime.inputGateBadStreak >= config.cannotJudgeEnterWindows) {
    runtime.inputGateActive = true;
  } else if (
    runtime.inputGateActive &&
    runtime.inputGateGoodStreak >= config.cannotJudgeExitWindows
  ) {
    runtime.inputGateActive = false;
  }

  if (!runtime.inputGateActive) {
    return {
      ...rawState,
      level: rawState.level === 'far' ? 'warn' : rawState.level,
      gated: false,
      bad_streak: runtime.inputGateBadStreak,
      good_streak: runtime.inputGateGoodStreak,
    };
  }

  return {
    ...rawState,
    level: 'far',
    gated: true,
    bad_streak: runtime.inputGateBadStreak,
    good_streak: runtime.inputGateGoodStreak,
  };
};

export const deriveNotFocusedSubtype = (
  payload: WindowMetrics,
  prediction: TwoStagePrediction,
  config: AttentionRuntimeConfig = ATTENTION_RUNTIME_CONFIG,
): NotFocusedSubtype => {
  const facePresentMean = getMetric(payload, 'facePresent_mean', 1);
  const facePresentMin = getMetric(payload, 'facePresent_min', 1);
  const faceDetectedScoreMean = getMetric(payload, 'faceDetectedScore_mean', 100);
  const faceDetectedScoreMin = getMetric(payload, 'faceDetectedScore_min', 100);
  const faceCenteredScoreMean = getMetric(payload, 'faceCenteredScore_mean', 100);
  const faceCenteredScoreMin = getMetric(payload, 'faceCenteredScore_min', 100);
  const selectedFaceAreaMean = getMetric(payload, 'selectedFaceArea_mean', 0.04);
  const selectedFaceAreaMin = getMetric(payload, 'selectedFaceArea_min', 0.04);
  const gazeDeviationMean = getMetric(payload, 'gazeDeviation_mean', 0);
  const gazeDeviationMax = getMetric(payload, 'gazeDeviation_max', 0);
  const absYawDeltaMean = getMetric(payload, 'abs_yaw_delta_from_baseline_mean', 0);
  const absPitchDeltaMean = getMetric(payload, 'abs_pitch_delta_from_baseline_mean', 0);
  const headPoseMagnitudeMean = getMetric(payload, 'head_pose_magnitude_mean', 0);
  const headPoseMagnitudeMax = getMetric(payload, 'head_pose_magnitude_max', 0);
  const frameMotionMean = getMetric(payload, 'frameMotion_mean', 0);
  const unfocusedProb = Number(prediction.probabilities?.unfocused_given_not_focused) || 0;
  const unstableProb = Number(prediction.probabilities?.unstable_given_not_focused) || 0;

  const faceLossScore =
    (facePresentMean < 0.7 ? 0.8 : 0) +
    (facePresentMin < 0.2 ? 0.8 : 0) +
    (faceDetectedScoreMean < 70 ? 0.6 : 0) +
    (faceDetectedScoreMin < 30 ? 0.7 : 0);
  const framingLossScore =
    (faceCenteredScoreMean < 55 ? 0.75 : 0) +
    (faceCenteredScoreMin < 24 ? 0.85 : 0) +
    (selectedFaceAreaMean < 0.02 ? 0.7 : 0) +
    (selectedFaceAreaMin < 0.012 ? 0.6 : 0);
  const gazeAwayScore =
    (gazeDeviationMean > 0.42 ? 0.8 : 0) +
    (gazeDeviationMax > 0.6 ? 0.9 : 0);
  const headAwayScore =
    (absYawDeltaMean > 12 ? 0.6 : 0) +
    (absPitchDeltaMean > 10 ? 0.55 : 0) +
    (headPoseMagnitudeMean > 20 ? 0.75 : 0) +
    (headPoseMagnitudeMax > 30 ? 0.75 : 0);
  const stillFacingScreenScore =
    (facePresentMean > 0.92 ? 0.35 : 0) +
    (faceCenteredScoreMean > 72 ? 0.35 : 0) +
    (selectedFaceAreaMean > 0.028 ? 0.25 : 0) +
    (gazeDeviationMean < 0.28 ? 0.4 : 0) +
    (headPoseMagnitudeMean < 13 ? 0.3 : 0) +
    (frameMotionMean < 0.02 ? 0.15 : 0);
  const unfocusedScore =
    faceLossScore +
    framingLossScore +
    gazeAwayScore +
    headAwayScore +
    Math.max(0, unfocusedProb - unstableProb) * 2.2 -
    stillFacingScreenScore;

  const severeFaceLoss = facePresentMean < 0.5 || facePresentMin < 0.15 || faceDetectedScoreMean < 55;
  const severeOffCenter =
    faceCenteredScoreMean < 40 || faceCenteredScoreMin < 20 || selectedFaceAreaMean < 0.018;
  const severeGazeAway = gazeDeviationMean > 0.46 || gazeDeviationMax > 0.64;
  const severeHeadAway =
    absYawDeltaMean > 14 || absPitchDeltaMean > 12 || headPoseMagnitudeMean > 22;

  const unfocused =
    unfocusedProb >= 0.28 ||
    unfocusedScore >= config.unfocusedDecisionThreshold ||
    (severeFaceLoss && severeOffCenter) ||
    (severeGazeAway && severeHeadAway) ||
    (severeFaceLoss && severeGazeAway) ||
    (severeOffCenter && severeHeadAway);

  return {
    prediction: unfocused ? 'unfocused' : 'unstable',
    reason: {
      severeFaceLoss,
      severeOffCenter,
      severeGazeAway,
      severeHeadAway,
      faceLossScore: round(faceLossScore, 3),
      framingLossScore: round(framingLossScore, 3),
      gazeAwayScore: round(gazeAwayScore, 3),
      headAwayScore: round(headAwayScore, 3),
      stillFacingScreenScore: round(stillFacingScreenScore, 3),
      unfocusedScore: round(unfocusedScore, 3),
      unstableProb: round(unstableProb, 4),
      unfocusedProb: round(unfocusedProb, 4),
    },
  };
};

export const stabilizeAttentionPrediction = (
  prediction: TwoStagePrediction,
  payload: WindowMetrics,
  runtime: AttentionRuntimeState,
  calibration: CalibrationState,
  nowMs: number,
  config: AttentionRuntimeConfig = ATTENTION_RUNTIME_CONFIG,
): StabilizedAttentionResult => {
  const rawFocusedGate = Number(prediction.probabilities?.focused_gate) || 0;
  const unstableGivenNotFocused =
    Number(prediction.probabilities?.unstable_given_not_focused) || 0;
  const unfocusedGivenNotFocused =
    Number(prediction.probabilities?.unfocused_given_not_focused) || 0;
  const distanceState = stabilizeDistanceState(evaluateDistanceState(payload, config), runtime, config);

  if (distanceState.level === 'far') {
    runtime.stabilizedPrediction = 'too_far';
    runtime.lastStabilizedAtMs = nowMs;
    runtime.predictionHistory = [];
    runtime.smoothedFocusedGate = null;

    return {
      stabilized_prediction: 'too_far',
      smoothing: {
        input_gate_active: true,
        input_gate_bad_streak: distanceState.bad_streak ?? 0,
        input_gate_good_streak: distanceState.good_streak ?? 0,
        input_gate_reasons: distanceState.reasons.join(','),
        face_area_mean: distanceState.face_area_mean,
        input_quality_mean: distanceState.input_quality_mean,
        face_detected_mean: distanceState.face_detected_mean,
        face_present_mean: distanceState.face_present_mean,
        face_centered_mean: distanceState.face_centered_mean,
      },
    };
  }

  const earTolerance = Math.max(0.03, runningStatStd(calibration.earStats) * 2.0);
  const gazeTolerance = Math.max(0.08, runningStatStd(calibration.gazeStats) * 2.2);
  const yawTolerance = Math.max(10, runningStatStd(calibration.yawStats) * 3.5);
  const pitchTolerance = Math.max(8, runningStatStd(calibration.pitchStats) * 3.5);
  const avgEar = getMetric(payload, 'avgEAR_mean', calibration.baselineEAR ?? 0);
  const gazeDeviation = getMetric(payload, 'gazeDeviation_mean', calibration.calibrationGazeDeviation ?? 0);
  const yaw = getMetric(payload, 'headPose_yaw_mean', calibration.baselineYaw ?? 0);
  const pitch = getMetric(payload, 'headPose_pitch_mean', calibration.baselinePitch ?? 0);
  const facePresentMean = getMetric(payload, 'facePresent_mean', 1);
  const faceCenteredScoreMean = getMetric(payload, 'faceCenteredScore_mean', 100);
  const inputQualityScoreMean = getMetric(payload, 'inputQualityScore_mean', 100);
  const frameMotionMean = getMetric(payload, 'frameMotion_mean', 0);
  const earWithinPersonalRange =
    calibration.baselineEAR != null
      ? clamp01(1 - Math.abs(avgEar - calibration.baselineEAR) / earTolerance)
      : 0;
  const gazeWithinPersonalRange =
    calibration.calibrationGazeDeviation != null
      ? clamp01(1 - Math.abs(gazeDeviation - calibration.calibrationGazeDeviation) / gazeTolerance)
      : 0;
  const headWithinPersonalRange =
    calibration.baselineYaw != null && calibration.baselinePitch != null
      ? clamp01(
          1 -
            Math.max(
              Math.abs(yaw - calibration.baselineYaw) / yawTolerance,
              Math.abs(pitch - calibration.baselinePitch) / pitchTolerance,
            ),
        )
      : 0;
  const personalFocusScore = clamp01(
    earWithinPersonalRange * 0.3 +
      gazeWithinPersonalRange * 0.42 +
      headWithinPersonalRange * 0.28,
  );
  const personalFocusBonus =
    personalFocusScore > 0.56 ? Math.min(0.2, (personalFocusScore - 0.56) * 0.62) : 0;
  const screenFacingScore = clamp01(
    personalFocusScore * 0.45 +
      clamp01(facePresentMean) * 0.16 +
      clamp01(faceCenteredScoreMean / 100) * 0.18 +
      clamp01(inputQualityScoreMean / 100) * 0.13 +
      (1 - clamp01(frameMotionMean / 0.04)) * 0.08,
  );
  const screenFacingBonus =
    screenFacingScore > 0.68 ? Math.min(0.1, (screenFacingScore - 0.68) * 0.36) : 0;

  if (runtime.smoothedFocusedGate == null) {
    runtime.smoothedFocusedGate = rawFocusedGate;
  } else {
    const alpha =
      rawFocusedGate >= runtime.smoothedFocusedGate
        ? config.focusedRiseAlpha
        : config.focusedFallAlpha;
    runtime.smoothedFocusedGate =
      runtime.smoothedFocusedGate * (1 - alpha) + rawFocusedGate * alpha;
  }
  const focusedGate = clamp01(
    runtime.smoothedFocusedGate + personalFocusBonus + screenFacingBonus,
  );

  runtime.predictionHistory.push({
    rawPrediction: prediction.prediction ?? 'error',
    focusedGate,
    rawFocusedGate,
    unstableGivenNotFocused,
    unfocusedGivenNotFocused,
    timestampMs: nowMs,
  });
  runtime.predictionHistory = runtime.predictionHistory.slice(-config.predictionHistoryLimit);

  const avgFocusedGate = average(runtime.predictionHistory.map(entry => entry.focusedGate));
  const avgUnstable = average(
    runtime.predictionHistory.map(entry => entry.unstableGivenNotFocused),
  );
  const focusedVotes = countRecentRaw(runtime.predictionHistory, 'focused');
  const unstableVotes = countRecentRaw(runtime.predictionHistory, 'unstable');
  const unfocusedVotes = countRecentRaw(runtime.predictionHistory, 'unfocused');
  const focusedStreak = countConsecutiveRawFromEnd(runtime.predictionHistory, 'focused');
  const unstableStreak = countConsecutiveRawFromEnd(runtime.predictionHistory, 'unstable');
  const unfocusedStreak = countConsecutiveRawFromEnd(runtime.predictionHistory, 'unfocused');
  const stateHoldElapsedMs = runtime.lastStabilizedAtMs
    ? nowMs - runtime.lastStabilizedAtMs
    : Number.POSITIVE_INFINITY;
  const currentHoldMs =
    runtime.stabilizedPrediction === 'unstable'
      ? config.unstableHoldMs
      : runtime.stabilizedPrediction === 'unfocused'
        ? config.unfocusedHoldMs
        : config.minStateHoldMs;
  const holdLocked = stateHoldElapsedMs < currentHoldMs;
  const gentleFocusedGuard =
    runtime.stabilizedPrediction === 'focused' &&
    screenFacingScore >= 0.64 &&
    avgFocusedGate >= 0.4 &&
    facePresentMean >= 0.85;

  let nextPrediction: AttentionRuntimeLabel =
    runtime.stabilizedPrediction === 'waiting'
      ? ((prediction.prediction as AttentionRuntimeLabel) ?? 'waiting')
      : runtime.stabilizedPrediction;

  if (runtime.stabilizedPrediction === 'focused') {
    if (
      holdLocked ||
      gentleFocusedGuard ||
      avgFocusedGate >= config.holdFocusedThreshold ||
      focusedVotes >= 1 ||
      focusedStreak >= 1
    ) {
      nextPrediction = 'focused';
    } else if (
      unstableStreak >= config.focusedToUnstableStreak ||
      (avgUnstable >= config.unstableThreshold && unstableVotes >= 2)
    ) {
      nextPrediction = 'unstable';
    } else if (
      unfocusedStreak >= config.focusedToUnfocusedStreak ||
      unfocusedVotes >= 2
    ) {
      nextPrediction = 'unfocused';
    }
  } else if (runtime.stabilizedPrediction === 'unstable') {
    if (holdLocked) {
      nextPrediction = 'unstable';
    } else if (
      avgFocusedGate >= config.recoverFocusedThreshold ||
      (screenFacingScore >= 0.62 && avgFocusedGate >= 0.4) ||
      focusedStreak >= config.unstableToFocusedStreak ||
      focusedVotes >= 1
    ) {
      nextPrediction = 'focused';
    } else if (unfocusedStreak >= 2 || unfocusedVotes >= 2) {
      nextPrediction = 'unfocused';
    } else {
      nextPrediction = 'unstable';
    }
  } else if (runtime.stabilizedPrediction === 'unfocused') {
    if (holdLocked) {
      nextPrediction = 'unfocused';
    } else if (
      avgFocusedGate >= config.recoverFocusedThreshold ||
      (screenFacingScore >= 0.64 && avgFocusedGate >= 0.42) ||
      focusedStreak >= config.unfocusedToFocusedStreak ||
      focusedVotes >= 1
    ) {
      nextPrediction = 'focused';
    } else if (unstableStreak >= 2 || unstableVotes >= 2) {
      nextPrediction = 'unstable';
    } else {
      nextPrediction = 'unfocused';
    }
  } else if (
    avgFocusedGate >= config.enterFocusedThreshold ||
    focusedVotes >= 2 ||
    (avgFocusedGate >= 0.54 && screenFacingScore >= 0.72)
  ) {
    nextPrediction = 'focused';
  } else if (avgUnstable >= config.unstableThreshold || unstableVotes >= 2) {
    nextPrediction = 'unstable';
  } else if (unfocusedVotes >= 2) {
    nextPrediction = 'unfocused';
  } else {
    nextPrediction = (prediction.prediction as AttentionRuntimeLabel) ?? 'error';
  }

  if (nextPrediction !== runtime.stabilizedPrediction) {
    runtime.lastStabilizedAtMs = nowMs;
  } else if (!runtime.lastStabilizedAtMs) {
    runtime.lastStabilizedAtMs = nowMs;
  }
  runtime.stabilizedPrediction = nextPrediction;

  return {
    stabilized_prediction: runtime.stabilizedPrediction,
    smoothing: {
      history_size: runtime.predictionHistory.length,
      avg_focused_gate: round(avgFocusedGate, 4),
      raw_focused_gate: round(rawFocusedGate, 4),
      smoothed_focused_gate: round(runtime.smoothedFocusedGate ?? rawFocusedGate, 4),
      personal_focus_score: round(personalFocusScore, 4),
      personal_focus_bonus: round(personalFocusBonus, 4),
      screen_facing_score: round(screenFacingScore, 4),
      screen_facing_bonus: round(screenFacingBonus, 4),
      avg_unstable_given_not_focused: round(avgUnstable, 4),
      focused_streak: focusedStreak,
      unstable_streak: unstableStreak,
      unfocused_streak: unfocusedStreak,
      hold_locked: holdLocked,
      gentle_focused_guard: gentleFocusedGuard,
      input_gate_active: distanceState.gated ?? false,
      input_gate_bad_streak: distanceState.bad_streak ?? 0,
      input_gate_good_streak: distanceState.good_streak ?? 0,
      hold_remaining_ms: Math.max(0, currentHoldMs - stateHoldElapsedMs),
      enter_focused_threshold: config.enterFocusedThreshold,
      recover_focused_threshold: config.recoverFocusedThreshold,
      hold_focused_threshold: config.holdFocusedThreshold,
      min_state_hold_ms: currentHoldMs,
    },
  };
};
