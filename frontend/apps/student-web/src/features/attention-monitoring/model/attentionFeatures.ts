import { ATTENTION_RUNTIME_CONFIG } from './attentionRuntimeModel';
import type {
  AttentionFeatureVector,
  AttentionFrameReasonCode,
  AttentionFrameSample,
  AttentionState,
  HeadPose,
  MediaPipeFaceResult,
  NormalizedLandmark,
} from './types';

const LEFT_EYE = [33, 160, 158, 133, 153, 144] as const;
const RIGHT_EYE = [362, 385, 387, 263, 373, 380] as const;
const LEFT_IRIS = [468, 469, 470, 471, 472] as const;
const RIGHT_IRIS = [473, 474, 475, 476, 477] as const;

const LOW_EAR_THRESHOLD = 0.2;
const GAZE_CENTER_THRESHOLD = 0.35;
const GAZE_AWAY_THRESHOLD = 0.5;

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

const clamp01 = (value: number): number => clamp(value, 0, 1);

const round = (value: number, digits = 3): number => {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
};

const score100 = (value: number): number => Math.round(clamp01(value) * 100);

const nullSafeAverage = (...values: Array<number | null | undefined>): number | null => {
  const valid = values.filter((value): value is number => value != null && Number.isFinite(value));
  if (valid.length === 0) {
    return null;
  }
  return valid.reduce((sum, value) => sum + value, 0) / valid.length;
};

const distance = (a?: NormalizedLandmark, b?: NormalizedLandmark): number => {
  if (!a || !b) {
    return 0;
  }

  const dz = (a.z ?? 0) - (b.z ?? 0);
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + dz ** 2);
};

const safeLandmark = (
  landmarks: NormalizedLandmark[] | undefined,
  index: number,
): NormalizedLandmark | undefined => landmarks?.[index];

const averageLandmarks = (
  landmarks: NormalizedLandmark[],
  indexes: readonly number[],
): NormalizedLandmark | undefined => {
  const points = indexes
    .map(index => safeLandmark(landmarks, index))
    .filter((point): point is NormalizedLandmark => point != null);

  if (points.length === 0) {
    return undefined;
  }

  return {
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
    z: points.reduce((sum, point) => sum + (point.z ?? 0), 0) / points.length,
  };
};

const calculateEAR = (
  landmarks: NormalizedLandmark[],
  indexes: readonly [number, number, number, number, number, number],
): number | null => {
  const [p1, p2, p3, p4, p5, p6] = indexes.map(index =>
    safeLandmark(landmarks, index),
  );
  const horizontal = distance(p1, p4);

  if (!p1 || !p2 || !p3 || !p4 || !p5 || !p6 || horizontal <= 0) {
    return null;
  }

  return round((distance(p2, p6) + distance(p3, p5)) / (2 * horizontal), 4);
};

const boundingBoxFromLandmarks = (
  landmarks: NormalizedLandmark[] | undefined,
): MediaPipeFaceResult['boundingBox'] => {
  if (!landmarks?.length) {
    return undefined;
  }

  const xs = landmarks.map(point => point.x);
  const ys = landmarks.map(point => point.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  return {
    x: clamp01(minX),
    y: clamp01(minY),
    width: clamp01(maxX - minX),
    height: clamp01(maxY - minY),
  };
};

const faceCenteredFromResult = (result: MediaPipeFaceResult): number => {
  const box = result.boundingBox ?? boundingBoxFromLandmarks(result.landmarks);
  if (!box) {
    return 0;
  }

  const centerX = box.x + box.width / 2;
  const centerY = box.y + box.height / 2;
  const centerDistance = Math.sqrt((centerX - 0.5) ** 2 + (centerY - 0.5) ** 2);
  const sizeScore = clamp01((box.width * box.height - 0.04) / 0.18);
  return clamp01((1 - centerDistance / 0.45) * 0.75 + sizeScore * 0.25);
};

const blendshape = (
  blendshapes: Record<string, number>,
  name: string,
): number => clamp01(blendshapes[name] ?? 0);

const eyeBlinkScore = (blendshapes: Record<string, number>): number =>
  Math.max(blendshape(blendshapes, 'eyeBlinkLeft'), blendshape(blendshapes, 'eyeBlinkRight'));

const gazeDeviationFromIris = (
  landmarks: NormalizedLandmark[],
): number | null => {
  if (landmarks.length < 478) {
    return null;
  }

  const leftIris = averageLandmarks(landmarks, LEFT_IRIS);
  const rightIris = averageLandmarks(landmarks, RIGHT_IRIS);
  const leftOuter = safeLandmark(landmarks, 33);
  const leftInner = safeLandmark(landmarks, 133);
  const rightInner = safeLandmark(landmarks, 362);
  const rightOuter = safeLandmark(landmarks, 263);

  if (!leftIris || !rightIris || !leftOuter || !leftInner || !rightInner || !rightOuter) {
    return null;
  }

  const leftEyeCenter = {
    x: (leftOuter.x + leftInner.x) / 2,
    y: (leftOuter.y + leftInner.y) / 2,
  };
  const rightEyeCenter = {
    x: (rightInner.x + rightOuter.x) / 2,
    y: (rightInner.y + rightOuter.y) / 2,
  };
  const leftEyeWidth = Math.max(distance(leftOuter, leftInner), 0.0001);
  const rightEyeWidth = Math.max(distance(rightInner, rightOuter), 0.0001);
  const leftDeviation =
    Math.sqrt((leftIris.x - leftEyeCenter.x) ** 2 + (leftIris.y - leftEyeCenter.y) ** 2) /
    leftEyeWidth;
  const rightDeviation =
    Math.sqrt((rightIris.x - rightEyeCenter.x) ** 2 + (rightIris.y - rightEyeCenter.y) ** 2) /
    rightEyeWidth;

  return round(clamp01((leftDeviation + rightDeviation) / 2 / 0.42), 4);
};

const gazeDeviationFromBlendshapes = (
  blendshapes: Record<string, number>,
): number => {
  const horizontal = Math.max(
    blendshape(blendshapes, 'eyeLookOutLeft'),
    blendshape(blendshapes, 'eyeLookOutRight'),
    blendshape(blendshapes, 'eyeLookInLeft'),
    blendshape(blendshapes, 'eyeLookInRight'),
  );
  const vertical = Math.max(
    blendshape(blendshapes, 'eyeLookUpLeft'),
    blendshape(blendshapes, 'eyeLookUpRight'),
    blendshape(blendshapes, 'eyeLookDownLeft'),
    blendshape(blendshapes, 'eyeLookDownRight'),
  );

  return round(Math.max(horizontal, vertical), 4);
};

export const headPoseFromMatrix = (
  matrix: number[] | undefined,
): HeadPose => {
  if (!matrix || matrix.length < 16) {
    return {};
  }

  const r00 = matrix[0];
  const r10 = matrix[1];
  const r11 = matrix[5];
  const r12 = matrix[9];
  const r20 = matrix[2];
  const r21 = matrix[6];
  const r22 = matrix[10];
  const sy = Math.sqrt(r00 * r00 + r10 * r10);
  const singular = sy < 1e-6;
  const radiansToDegrees = 180 / Math.PI;

  if (singular) {
    return {
      pitch: round(Math.atan2(-r12, r11) * radiansToDegrees, 1),
      yaw: round(Math.atan2(-r20, sy) * radiansToDegrees, 1),
      roll: 0,
    };
  }

  return {
    pitch: round(Math.atan2(r21, r22) * radiansToDegrees, 1),
    yaw: round(Math.atan2(-r20, sy) * radiansToDegrees, 1),
    roll: round(Math.atan2(r10, r00) * radiansToDegrees, 1),
  };
};

const getHeadPose = (result: MediaPipeFaceResult): HeadPose =>
  result.headEulerAngles ?? headPoseFromMatrix(result.facialTransformationMatrix);

const isHeadAway = (pose: HeadPose): boolean =>
  Math.abs(pose.yaw ?? 0) >= 30 ||
  Math.abs(pose.pitch ?? 0) >= 20 ||
  Math.abs(pose.roll ?? 0) >= 25;

const inputQualityScoreFromResult = ({
  result,
  faceDetectedScore,
  faceCenteredScore,
}: {
  result: MediaPipeFaceResult;
  faceDetectedScore: number;
  faceCenteredScore: number;
}): number => {
  const quality = result.frameQuality;
  const config = ATTENTION_RUNTIME_CONFIG;
  const blurComponent =
    quality?.blurScore == null
      ? config.featureBlurDefaultScore
      : clamp01(quality.blurScore / config.featureBlurGoodScore);
  const occlusionComponent =
    quality?.occlusionScore == null ? 1 : 1 - clamp01(quality.occlusionScore);
  const jitterPenalty =
    quality?.landmarkJitterScore == null ? 0 : clamp01(quality.landmarkJitterScore);
  const flowPenalty =
    quality?.opticalFlowMean == null
      ? 0
      : clamp01(quality.opticalFlowMean / config.featureOpticalFlowHigh);
  const brightnessStdPenalty =
    quality?.brightnessStd == null
      ? 0
      : clamp01(quality.brightnessStd / config.featureBrightnessStdHigh);

  return score100(
    clamp01(
      faceDetectedScore / 100 * 0.3 +
        faceCenteredScore / 100 * 0.2 +
        blurComponent * 0.2 +
        occlusionComponent * 0.15 +
        (1 - jitterPenalty) * 0.1 +
        (1 - Math.max(flowPenalty, brightnessStdPenalty)) * 0.05,
    ),
  );
};

const dominantState = ({
  facePresent,
  engagementScore,
  gazeCentered,
  headAway,
  lowEAR,
}: {
  facePresent: boolean;
  engagementScore: number;
  gazeCentered: boolean;
  headAway: boolean;
  lowEAR: boolean;
}): AttentionState => {
  if (!facePresent) {
    return 'AWAY';
  }

  if (lowEAR) {
    return 'DROWSY';
  }

  if (!gazeCentered || headAway) {
    return 'WANDERING';
  }

  return engagementScore >= 75 ? 'FOCUSED' : 'WANDERING';
};

const buildReasonCodes = ({
  result,
  lowEAR,
  gazeDeviation,
  headAway,
  confidence,
}: {
  result: MediaPipeFaceResult;
  lowEAR: boolean;
  gazeDeviation: number | null;
  headAway: boolean;
  confidence: number;
}): AttentionFrameReasonCode[] => {
  const reasons: AttentionFrameReasonCode[] = [];

  if (result.pluginStatus === 'model-unavailable') {
    reasons.push('MODEL_UNAVAILABLE');
  }
  if (result.pluginStatus === 'native-unavailable') {
    reasons.push('CAMERA_UNAVAILABLE');
  }
  if (!result.facePresent) {
    reasons.push('NO_FACE');
  }
  if (lowEAR) {
    reasons.push('LOW_EAR');
  }
  if ((gazeDeviation ?? 0) > GAZE_AWAY_THRESHOLD) {
    reasons.push('GAZE_AWAY');
  }
  if (headAway) {
    reasons.push('HEAD_AWAY');
  }
  if (confidence < 0.45 && result.facePresent) {
    reasons.push('LOW_CONFIDENCE');
  }

  return Array.from(new Set(reasons));
};

export const createAttentionFrameSample = ({
  result,
  previousSample,
  baselineEAR,
}: {
  result: MediaPipeFaceResult;
  previousSample?: AttentionFrameSample;
  baselineEAR?: number | null;
}): AttentionFrameSample => {
  const landmarks = result.landmarks ?? [];
  const leftEAR = result.facePresent ? calculateEAR(landmarks, LEFT_EYE) : null;
  const rightEAR = result.facePresent ? calculateEAR(landmarks, RIGHT_EYE) : null;
  const avgEAR =
    leftEAR != null && rightEAR != null ? round((leftEAR + rightEAR) / 2, 4) : null;
  const smoothedEAR =
    avgEAR == null
      ? previousSample?.smoothedEAR ?? null
      : previousSample?.smoothedEAR == null
        ? avgEAR
        : round(previousSample.smoothedEAR * 0.7 + avgEAR * 0.3, 4);
  const effectiveBaseline = baselineEAR ?? previousSample?.baselineEAR ?? null;
  const earRatio =
    avgEAR != null && effectiveBaseline != null && effectiveBaseline > 0
      ? round(avgEAR / effectiveBaseline, 4)
      : null;
  const blinkScore = eyeBlinkScore(result.blendshapes);
  const lowEAR =
    avgEAR != null &&
    (effectiveBaseline != null ? avgEAR / effectiveBaseline < 0.62 : avgEAR < LOW_EAR_THRESHOLD);
  const gazeDeviation = result.facePresent
    ? gazeDeviationFromIris(landmarks) ?? gazeDeviationFromBlendshapes(result.blendshapes)
    : null;
  const gazeCentered =
    result.facePresent && gazeDeviation != null && gazeDeviation <= GAZE_CENTER_THRESHOLD;
  const faceCenteredScore = score100(faceCenteredFromResult(result));
  const faceDetectedScore = result.facePresent ? 100 : 0;
  const blurScore = result.frameQuality?.blurScore ?? null;
  const brightnessMean = result.frameQuality?.brightnessMean ?? null;
  const brightnessStd = result.frameQuality?.brightnessStd ?? null;
  const opticalFlowMean = result.frameQuality?.opticalFlowMean ?? null;
  const opticalFlowStd = result.frameQuality?.opticalFlowStd ?? null;
  const landmarkJitterScore = result.frameQuality?.landmarkJitterScore ?? null;
  const occlusionScore = result.frameQuality?.occlusionScore ?? null;
  const inputQualityScore = inputQualityScoreFromResult({
    result,
    faceDetectedScore,
    faceCenteredScore,
  });
  const eyeOpenScore = score100(
    avgEAR != null
      ? effectiveBaseline != null
        ? clamp01(avgEAR / effectiveBaseline)
        : clamp01((avgEAR - 0.12) / 0.16)
      : Math.max(0, 1 - blinkScore),
  );
  const gazeCenterScore = score100(gazeDeviation == null ? 0 : 1 - gazeDeviation);
  const headPose = getHeadPose(result);
  const headDelta = {
    pitch:
      headPose.pitch == null || previousSample?.headPose.pitch == null
        ? null
        : round(headPose.pitch - previousSample.headPose.pitch, 3),
    roll:
      headPose.roll == null || previousSample?.headPose.roll == null
        ? null
        : round(headPose.roll - previousSample.headPose.roll, 3),
    yaw:
      headPose.yaw == null || previousSample?.headPose.yaw == null
        ? null
        : round(headPose.yaw - previousSample.headPose.yaw, 3),
  };
  const headAway = isHeadAway(headPose);
  const headStableScore = score100(
    1 -
      Math.abs(headPose.yaw ?? 0) / 45 -
      Math.abs(headPose.pitch ?? 0) / 40 -
      Math.abs(headPose.roll ?? 0) / 55,
  );
  const motionDelta =
    previousSample?.faceCenteredScore == null
      ? 0
      : Math.abs(faceCenteredScore - previousSample.faceCenteredScore) / 100;
  const opticalFlowPenalty =
    opticalFlowMean == null
      ? 0
      : clamp01(opticalFlowMean / ATTENTION_RUNTIME_CONFIG.featureOpticalFlowHigh);
  const jitterPenalty =
    landmarkJitterScore == null ? 0 : clamp01(landmarkJitterScore);
  const motionStableScore = score100(
    1 -
      Math.max(
        motionDelta / ATTENTION_RUNTIME_CONFIG.featureMotionDeltaHigh,
        opticalFlowPenalty,
        jitterPenalty,
      ),
  );
  const engagementScore = Math.round(
    eyeOpenScore * 0.35 +
      gazeCenterScore * 0.35 +
      faceDetectedScore * 0.15 +
      inputQualityScore * 0.15,
  );
  const attentionState = dominantState({
    facePresent: result.facePresent,
    engagementScore,
    gazeCentered,
    headAway,
    lowEAR,
  });
  const boundingBox = result.boundingBox ?? boundingBoxFromLandmarks(landmarks);

  return {
    timestampMs: result.timestampMs,
    facePresent: result.facePresent,
    faceCount: result.faceCount,
    confidence: result.confidence,
    selectedFaceArea: boundingBox == null ? 0 : round(boundingBox.width * boundingBox.height, 4),
    frameWidth: result.frameWidth ?? 0,
    frameHeight: result.frameHeight ?? 0,
    landmarksCount: result.landmarksCount,
    leftEAR,
    rightEAR,
    avgEAR,
    smoothedEAR,
    baselineEAR: effectiveBaseline,
    earRatio,
    lowEAR,
    gazeDeviation,
    gazeCentered,
    gazeCenterScore,
    inputQualityScore,
    faceCenteredScore,
    faceDetectedScore,
    eyeOpenScore,
    headPose,
    headDelta,
    headAway,
    headStableScore,
    motionStableScore,
    blurScore,
    brightnessMean,
    brightnessStd,
    opticalFlowMean,
    opticalFlowStd,
    landmarkJitterScore,
    occlusionScore,
    engagementScore,
    attentionState,
    reasonCodes: buildReasonCodes({
      result,
      lowEAR,
      gazeDeviation,
      headAway,
      confidence: result.confidence,
    }),
    pluginStatus: result.pluginStatus,
    error: result.error,
    blendshapes: result.blendshapes,
  };
};

export const extractAttentionFeatures = (
  result: MediaPipeFaceResult | null | undefined,
  previous?: AttentionFeatureVector,
): AttentionFeatureVector => {
  const timestampMs = result?.timestampMs ?? Date.now();
  const hasFace = Boolean(result?.facePresent);

  if (!result || !hasFace) {
    return {
      timestampMs,
      hasFace: false,
      faceConfidence: 0,
      faceCentered: 0,
      eyeOpen: 0,
      gazeForward: 0,
      headStable: 0,
      motionStable: previous?.hasFace ? 0.25 : 0.6,
    };
  }

  const sample = createAttentionFrameSample({ result });

  return {
    timestampMs,
    hasFace,
    faceConfidence: clamp01(result.confidence),
    faceCentered: sample.faceCenteredScore / 100,
    eyeOpen: sample.eyeOpenScore / 100,
    gazeForward: sample.gazeCenterScore / 100,
    headStable: sample.headStableScore / 100,
    motionStable: nullSafeAverage(sample.motionStableScore / 100, sample.inputQualityScore / 100) ?? sample.motionStableScore / 100,
  };
};
