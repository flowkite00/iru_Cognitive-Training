import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Camera,
  runAtTargetFps,
  useCameraDevice,
  useCameraPermission,
  useFrameProcessor,
  VisionCameraProxy,
  type Frame,
  type FrameProcessorPlugin,
} from 'react-native-vision-camera';
import { useRunOnJS } from 'react-native-worklets-core';

import {
  createAttentionFrameSample,
  createInitialAttentionCalibration,
  isAttentionCalibrationReady,
  updateAttentionCalibration,
  type AttentionCalibrationState,
  type AttentionFrameSample,
  type MediaPipeFaceResult,
  type MediaPipePluginStatus,
  type NormalizedLandmark,
} from '@/src/features/attention-monitoring';

type NativeFaceLandmarksResult = {
  error?: string;
  faceCount?: number;
  faces?: Array<{
    blendshapes?: Record<string, number>;
    facialTransformationMatrix?: number[];
    landmarks?: Array<{ x?: number; y?: number; z?: number }>;
  }>;
  frameHeight?: number;
  frameQuality?: MediaPipeFaceResult['frameQuality'];
  frameWidth?: number;
  inputTimestampMs?: number;
  status?: string;
  timestampMs?: number;
  payloadJson?: string;
};

type HeadPose = {
  pitch?: number;
  roll?: number;
  yaw?: number;
};

type DistanceEvaluation = {
  level: 'good' | 'warn' | 'far';
  message: string;
  reasons: string[];
};

type MotionEvaluation = {
  centerDelta: number;
  headPoseDelta: number;
  landmarkJitter: number;
  level: 'stable' | 'warn' | 'moving';
  message: string;
  reasons: string[];
};

type MotionSnapshot = {
  area: number;
  centerX: number;
  centerY: number;
  headPose: HeadPose;
  landmarks: NormalizedLandmark[];
  timestampMs: number;
};

type FrameProcessorPluginInitializer = {
  initFrameProcessorPlugin?: (
    name: string,
    options?: Record<string, unknown>,
  ) => FrameProcessorPlugin | undefined;
};

type MediaPipeCameraPreviewProps = {
  isRecognized: boolean;
  onFaceGuideChange?: (state: {
    centerX: number;
    centerY: number;
    facePresent: boolean;
    progress: number;
    remainingSeconds: number;
    size: number;
  }) => void;
  onRecognized: (result: { confidence: number; source: 'mediapipe' }) => void;
  onStatusTextChange?: (statusText: string) => void;
  showStatus?: boolean;
};

const RECOGNITION_CONFIDENCE_THRESHOLD = 0.65;
const CALIBRATION_MS = 6000;
const CALIBRATION_MIN_ACCEPTED_SAMPLES = 45;
const MAX_CALIBRATION_SAMPLE_GAP_MS = 1500;
const MAX_ACCEPTED_CENTER_DELTA = 0.08;
const WARN_CENTER_DELTA = 0.045;
const MAX_ACCEPTED_HEAD_POSE_DELTA = 10;
const WARN_HEAD_POSE_DELTA = 6;
const MAX_ACCEPTED_LANDMARK_JITTER = 0.035;
const WARN_LANDMARK_JITTER = 0.02;
const MIN_RECOGNITION_LANDMARKS = 478;
const MIN_ACCEPTED_EAR = 0.18;
const MAX_ACCEPTED_GAZE_DEVIATION = 0.4;
const MIN_ACCEPTED_FACE_CENTER_SCORE = 35;
const MIN_ACCEPTED_FACE_AREA = 0.018;
const WARN_FACE_AREA = 0.026;
const MIN_INPUT_QUALITY_SCORE = 52;
const WARN_INPUT_QUALITY_SCORE = 65;
const MIN_FACE_DETECTED_SCORE = 45;
const WARN_FACE_DETECTED_SCORE = 70;
const MIN_FACE_PRESENT_SCORE = 0.65;
const WARN_FACE_PRESENT_SCORE = 0.85;
const WARN_FACE_CENTER_SCORE = 55;

const LEFT_EYE = [33, 160, 158, 133, 153, 144] as const;
const RIGHT_EYE = [362, 385, 387, 263, 373, 380] as const;
const LEFT_IRIS = [468, 469, 470, 471, 472] as const;
const RIGHT_IRIS = [473, 474, 475, 476, 477] as const;
const MOTION_STABILITY_LANDMARKS = [1, 10, 33, 133, 263, 362, 152, 234, 454] as const;

const pluginStatusFromNative = (status: string | undefined): MediaPipePluginStatus => {
  'worklet';

  switch (status) {
    case 'disabled':
    case 'error':
    case 'initializing':
    case 'model-unavailable':
    case 'native-unavailable':
    case 'no-image':
    case 'ok':
      return status;
    default:
      return 'error';
  }
};

const confidenceFromBlendshapes = (
  facePresent: boolean,
  blendshapes: Record<string, number>,
): number => {
  'worklet';

  if (!facePresent) {
    return 0;
  }

  const neutral = blendshapes.neutral;
  return typeof neutral === 'number'
    ? Math.max(0.5, Math.min(1, neutral + 0.35))
    : 0.85;
};

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

const clamp01 = (value: number): number => clamp(value, 0, 1);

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

  return (distance(p2, p6) + distance(p3, p5)) / (2 * horizontal);
};

const boundingBoxFromLandmarks = (landmarks: NormalizedLandmark[]) => {
  if (landmarks.length === 0) {
    return null;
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

const faceCenteredScoreFromLandmarks = (landmarks: NormalizedLandmark[]): number => {
  const box = boundingBoxFromLandmarks(landmarks);
  if (!box) {
    return 0;
  }

  const centerX = box.x + box.width / 2;
  const centerY = box.y + box.height / 2;
  const centerDistance = Math.sqrt((centerX - 0.5) ** 2 + (centerY - 0.5) ** 2);
  const sizeScore = clamp01((box.width * box.height - 0.04) / 0.18);
  return Math.round(clamp01((1 - centerDistance / 0.45) * 0.75 + sizeScore * 0.25) * 100);
};

const gazeDeviationFromIris = (landmarks: NormalizedLandmark[]): number | null => {
  if (landmarks.length < MIN_RECOGNITION_LANDMARKS) {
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

  return clamp01((leftDeviation + rightDeviation) / 2 / 0.42);
};

const headPoseFromMatrix = (matrix: number[] | undefined): HeadPose => {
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
      pitch: Math.atan2(-r12, r11) * radiansToDegrees,
      yaw: Math.atan2(-r20, sy) * radiansToDegrees,
      roll: 0,
    };
  }

  return {
    pitch: Math.atan2(r21, r22) * radiansToDegrees,
    yaw: Math.atan2(-r20, sy) * radiansToDegrees,
    roll: Math.atan2(r10, r00) * radiansToDegrees,
  };
};

const isHeadAway = (pose: HeadPose): boolean =>
  Math.abs(pose.yaw ?? 0) >= 30 ||
  Math.abs(pose.pitch ?? 0) >= 20 ||
  Math.abs(pose.roll ?? 0) >= 25;

const inputQualityScoreFromMetrics = ({
  faceCenteredScore,
  faceDetectedScore,
}: {
  faceCenteredScore: number;
  faceDetectedScore: number;
}): number =>
  Math.round(
    clamp01(
      faceDetectedScore / 100 * 0.3 +
        faceCenteredScore / 100 * 0.2 +
        0.8 * 0.2 +
        1 * 0.15 +
        1 * 0.1 +
        1 * 0.05,
    ) * 100,
  );

const evaluateDistanceState = ({
  faceArea,
  faceCenteredScore,
  faceDetectedScore,
  facePresentScore,
  inputQualityScore,
}: {
  faceArea: number;
  faceCenteredScore: number;
  faceDetectedScore: number;
  facePresentScore: number;
  inputQualityScore: number;
}): DistanceEvaluation => {
  const reasons: string[] = [];

  if (faceArea < MIN_ACCEPTED_FACE_AREA) {
    reasons.push('face_too_small');
  }
  if (inputQualityScore < MIN_INPUT_QUALITY_SCORE) {
    reasons.push('low_quality');
  }
  if (faceDetectedScore < MIN_FACE_DETECTED_SCORE) {
    reasons.push('low_face_detection');
  }
  if (facePresentScore < MIN_FACE_PRESENT_SCORE) {
    reasons.push('face_not_stable');
  }
  if (faceCenteredScore < MIN_ACCEPTED_FACE_CENTER_SCORE) {
    reasons.push('bad_framing');
  }

  if (reasons.length > 0) {
    return {
      level: 'far',
      message: '얼굴 거리나 화면 맞춤이 좋지 않아요.',
      reasons,
    };
  }

  const warnReasons: string[] = [];
  if (faceArea < WARN_FACE_AREA) {
    warnReasons.push('face_borderline_small');
  }
  if (inputQualityScore < WARN_INPUT_QUALITY_SCORE) {
    warnReasons.push('quality_borderline');
  }
  if (faceDetectedScore < WARN_FACE_DETECTED_SCORE) {
    warnReasons.push('face_detection_borderline');
  }
  if (facePresentScore < WARN_FACE_PRESENT_SCORE) {
    warnReasons.push('face_stability_borderline');
  }
  if (faceCenteredScore < WARN_FACE_CENTER_SCORE) {
    warnReasons.push('framing_borderline');
  }

  if (warnReasons.length > 0) {
    return {
      level: 'warn',
      message: '조금 멀거나 화면 맞춤이 경계 상태예요.',
      reasons: warnReasons,
    };
  }

  return {
    level: 'good',
    message: '얼굴 거리와 화면 맞춤이 좋아요.',
    reasons: [],
  };
};

const createMotionSnapshot = ({
  area,
  box,
  headPose,
  landmarks,
  timestampMs,
}: {
  area: number;
  box: NonNullable<ReturnType<typeof boundingBoxFromLandmarks>>;
  headPose: HeadPose;
  landmarks: NormalizedLandmark[];
  timestampMs: number;
}): MotionSnapshot => ({
  area,
  centerX: box.x + box.width / 2,
  centerY: box.y + box.height / 2,
  headPose,
  landmarks,
  timestampMs,
});

const landmarkJitterFromSnapshots = (
  previous: MotionSnapshot,
  current: MotionSnapshot,
): number => {
  const scale = Math.max(Math.sqrt(Math.max(current.area, previous.area)), 0.12);
  const centerDeltaX = current.centerX - previous.centerX;
  const centerDeltaY = current.centerY - previous.centerY;
  let sum = 0;
  let count = 0;

  MOTION_STABILITY_LANDMARKS.forEach(index => {
    const previousPoint = safeLandmark(previous.landmarks, index);
    const currentPoint = safeLandmark(current.landmarks, index);
    if (!previousPoint || !currentPoint) {
      return;
    }

    const dx = currentPoint.x - previousPoint.x - centerDeltaX;
    const dy = currentPoint.y - previousPoint.y - centerDeltaY;
    sum += (dx * dx + dy * dy) / (scale * scale);
    count += 1;
  });

  return count === 0 ? 0 : Math.sqrt(sum / count);
};

const evaluateMotionState = (
  previous: MotionSnapshot | null,
  current: MotionSnapshot,
): MotionEvaluation => {
  if (previous == null || current.timestampMs - previous.timestampMs > 350) {
    return {
      centerDelta: 0,
      headPoseDelta: 0,
      landmarkJitter: 0,
      level: 'stable',
      message: '움직임 기준을 잡는 중이에요.',
      reasons: [],
    };
  }

  const scale = Math.max(Math.sqrt(Math.max(current.area, previous.area)), 0.12);
  const centerDelta =
    Math.sqrt((current.centerX - previous.centerX) ** 2 + (current.centerY - previous.centerY) ** 2) /
    scale;
  const headPoseDelta = Math.max(
    Math.abs((current.headPose.yaw ?? 0) - (previous.headPose.yaw ?? 0)),
    Math.abs((current.headPose.pitch ?? 0) - (previous.headPose.pitch ?? 0)),
    Math.abs((current.headPose.roll ?? 0) - (previous.headPose.roll ?? 0)),
  );
  const landmarkJitter = landmarkJitterFromSnapshots(previous, current);

  const movingReasons: string[] = [];
  if (centerDelta > MAX_ACCEPTED_CENTER_DELTA) movingReasons.push('face_moved');
  if (headPoseDelta > MAX_ACCEPTED_HEAD_POSE_DELTA) movingReasons.push('head_moved');
  if (landmarkJitter > MAX_ACCEPTED_LANDMARK_JITTER) movingReasons.push('landmark_jitter');

  if (movingReasons.length > 0) {
    return {
      centerDelta,
      headPoseDelta,
      landmarkJitter,
      level: 'moving',
      message: '움직임이 커요. 잠시 정지해 주세요.',
      reasons: movingReasons,
    };
  }

  const warnReasons: string[] = [];
  if (centerDelta > WARN_CENTER_DELTA) warnReasons.push('face_motion_borderline');
  if (headPoseDelta > WARN_HEAD_POSE_DELTA) warnReasons.push('head_motion_borderline');
  if (landmarkJitter > WARN_LANDMARK_JITTER) warnReasons.push('jitter_borderline');

  if (warnReasons.length > 0) {
    return {
      centerDelta,
      headPoseDelta,
      landmarkJitter,
      level: 'warn',
      message: '움직임이 조금 있어요.',
      reasons: warnReasons,
    };
  }

  return {
    centerDelta,
    headPoseDelta,
    landmarkJitter,
    level: 'stable',
    message: '움직임이 안정적이에요.',
    reasons: [],
  };
};

const motionRank = (level: MotionEvaluation['level']): number => {
  switch (level) {
    case 'moving':
      return 2;
    case 'warn':
      return 1;
    case 'stable':
      return 0;
  }
};

const stricterMotionState = (
  first: MotionEvaluation,
  second: MotionEvaluation,
): MotionEvaluation =>
  motionRank(second.level) > motionRank(first.level)
    ? {
        ...second,
        centerDelta: Math.max(first.centerDelta, second.centerDelta),
        headPoseDelta: Math.max(first.headPoseDelta, second.headPoseDelta),
        landmarkJitter: Math.max(first.landmarkJitter, second.landmarkJitter),
        reasons: Array.from(new Set([...first.reasons, ...second.reasons])),
      }
    : {
        ...first,
        centerDelta: Math.max(first.centerDelta, second.centerDelta),
        headPoseDelta: Math.max(first.headPoseDelta, second.headPoseDelta),
        landmarkJitter: Math.max(first.landmarkJitter, second.landmarkJitter),
        reasons: Array.from(new Set([...first.reasons, ...second.reasons])),
      };

const firstBlockingReason = ({
  avgEAR,
  distanceState,
  gazeDeviation,
  headAway,
  motionState,
  result,
}: {
  avgEAR: number | null;
  distanceState: DistanceEvaluation;
  gazeDeviation: number | null;
  headAway: boolean;
  motionState: MotionEvaluation;
  result: MediaPipeFaceResult;
}): string => {
  if (!result.facePresent) {
    return '얼굴을 화면에 맞춰주세요.';
  }
  if (result.landmarksCount < MIN_RECOGNITION_LANDMARKS) {
    return `얼굴 특징점을 찾는 중이에요. ${result.landmarksCount}/${MIN_RECOGNITION_LANDMARKS}`;
  }
  if (distanceState.level === 'far') {
    return distanceState.reasons.includes('face_too_small')
      ? '조금 더 가까이 와 주세요.'
      : '얼굴을 화면 가운데에 맞춰주세요.';
  }
  if (motionState.level === 'moving') {
    return motionState.message;
  }
  if (avgEAR == null || avgEAR < MIN_ACCEPTED_EAR) {
    return '눈을 뜨고 정면을 봐주세요.';
  }
  if (gazeDeviation == null || gazeDeviation > MAX_ACCEPTED_GAZE_DEVIATION) {
    return '시선을 화면 중앙에 맞춰주세요.';
  }
  if (headAway) {
    return '고개를 정면으로 맞춰주세요.';
  }
  if (result.confidence < RECOGNITION_CONFIDENCE_THRESHOLD) {
    return '얼굴 인식 신뢰도가 낮아요.';
  }

  return distanceState.message;
};

const collectingStatusText = ({
  acceptedSamples,
  distanceState,
  motionState,
}: {
  acceptedSamples: number;
  distanceState: DistanceEvaluation;
  motionState: MotionEvaluation;
}): string => {
  if (motionState.level === 'warn') {
    return '조금 흔들렸어요. 잠깐 멈춰 볼까요?';
  }
  if (distanceState.level === 'warn') {
    return '조금 더 가까이 와 주세요.';
  }
  if (acceptedSamples >= Math.ceil(CALIBRATION_MIN_ACCEPTED_SAMPLES * 0.75)) {
    return '좋아요. 거의 다 됐어요.';
  }
  return '좋아요. 잠깐만 그대로 있어 주세요.';
};

const toMediaPipeFaceResult = (
  nativeResult: NativeFaceLandmarksResult | null | undefined,
): MediaPipeFaceResult => {
  'worklet';

  const parsedResult =
    typeof nativeResult?.payloadJson === 'string'
      ? (JSON.parse(nativeResult.payloadJson) as NativeFaceLandmarksResult)
      : nativeResult;
  const firstFace = parsedResult?.faces?.[0];
  const faces =
    parsedResult?.faces?.map((face, index) => ({
      index,
      landmarks:
        face.landmarks?.filter(
          point => typeof point.x === 'number' && typeof point.y === 'number',
        ).map(point => ({
          x: point.x ?? 0,
          y: point.y ?? 0,
          z: point.z,
        })) ?? [],
      blendshapes: face.blendshapes ?? {},
      facialTransformationMatrix: face.facialTransformationMatrix ?? [],
    })) ?? [];
  const landmarks = faces[0]?.landmarks ?? [];
  const facePresent = (parsedResult?.faceCount ?? 0) > 0 && landmarks.length > 0;
  const blendshapes = faces[0]?.blendshapes ?? firstFace?.blendshapes ?? {};
  const pluginStatus = pluginStatusFromNative(parsedResult?.status);

  return {
    timestampMs: parsedResult?.timestampMs ?? Date.now(),
    inputTimestampMs: parsedResult?.inputTimestampMs,
    faceCount: parsedResult?.faceCount ?? 0,
    facePresent,
    faces,
    facialTransformationMatrix: faces[0]?.facialTransformationMatrix,
    confidence: confidenceFromBlendshapes(facePresent, blendshapes),
    landmarks,
    landmarksCount: landmarks.length,
    blendshapes,
    frameHeight: parsedResult?.frameHeight,
    frameQuality: parsedResult?.frameQuality,
    frameWidth: parsedResult?.frameWidth,
    pluginStatus,
    status: pluginStatus,
    error: parsedResult?.error,
  };
};

export function MediaPipeCameraPreview({
  isRecognized,
  onFaceGuideChange,
  onRecognized,
  onStatusTextChange,
  showStatus = true,
}: MediaPipeCameraPreviewProps) {
  const device = useCameraDevice('front');
  const { hasPermission, requestPermission } = useCameraPermission();
  const [statusText, setStatusText] = useState('카메라를 준비하고 있어요');
  const acceptedSamplesRef = useRef(0);
  const calibrationStartedAtRef = useRef<number | null>(null);
  const lastAcceptedSampleAtRef = useRef<number | null>(null);
  const calibrationAnchorSnapshotRef = useRef<MotionSnapshot | null>(null);
  const previousMotionSnapshotRef = useRef<MotionSnapshot | null>(null);
  const attentionCalibrationRef = useRef<AttentionCalibrationState>(
    createInitialAttentionCalibration(),
  );
  const previousAttentionSampleRef = useRef<AttentionFrameSample | undefined>(undefined);
  const lastFaceDebugLoggedAtRef = useRef(0);

  const nativePlugin = useMemo<FrameProcessorPlugin | undefined>(
    () =>
      (VisionCameraProxy as FrameProcessorPluginInitializer)?.initFrameProcessorPlugin?.(
        'FaceLandmarksFrameProcessorPlugin',
        {
          modelAssetPath: 'face_landmarker.task',
          maxFaces: 1,
          minFaceDetectionConfidence: 0.5,
          minFacePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
          outputBlendshapes: true,
          outputFacialTransformationMatrixes: true,
        },
      ),
    [],
  );

  const updateStatusText = useCallback(
    (nextStatusText: string) => {
      setStatusText(nextStatusText);
      onStatusTextChange?.(nextStatusText);
    },
    [onStatusTextChange],
  );

  const updateFaceGuide = useCallback(
    ({
      box,
      facePresent,
      progress = 0,
      remainingSeconds = Math.ceil(CALIBRATION_MS / 1000),
    }: {
      box: ReturnType<typeof boundingBoxFromLandmarks>;
      facePresent: boolean;
      progress?: number;
      remainingSeconds?: number;
    }) => {
      if (!box || !facePresent) {
        onFaceGuideChange?.({
          centerX: 0.5,
          centerY: 0.48,
          facePresent: false,
          progress: 0,
          remainingSeconds: Math.ceil(CALIBRATION_MS / 1000),
          size: 370,
        });
        return;
      }

      onFaceGuideChange?.({
        centerX: 0.5,
        centerY: 0.48,
        facePresent,
        progress: clamp01(progress),
        remainingSeconds: Math.max(0, Math.min(Math.ceil(CALIBRATION_MS / 1000), remainingSeconds)),
        size: 370,
      });
    },
    [onFaceGuideChange],
  );

  const handleResult = useCallback(
    (result: MediaPipeFaceResult) => {
      if (isRecognized) {
        return;
      }

      if (
        result.pluginStatus !== 'ok' &&
        result.timestampMs - lastFaceDebugLoggedAtRef.current >= 1000
      ) {
        lastFaceDebugLoggedAtRef.current = result.timestampMs;
        console.warn('[student-app face-debug]', {
          confidence: result.confidence,
          error: result.error ?? '',
          faceCount: result.faceCount,
          facePresent: result.facePresent,
          landmarksCount: result.landmarksCount,
          pluginStatus: result.pluginStatus,
        });
      }

      if (result.pluginStatus !== 'ok') {
        acceptedSamplesRef.current = 0;
        calibrationStartedAtRef.current = null;
        lastAcceptedSampleAtRef.current = null;
        calibrationAnchorSnapshotRef.current = null;
        previousMotionSnapshotRef.current = null;
        attentionCalibrationRef.current = createInitialAttentionCalibration();
        previousAttentionSampleRef.current = undefined;
        updateFaceGuide({ box: null, facePresent: false });
        updateStatusText(result.error ?? `MediaPipe status: ${result.pluginStatus}`);
        return;
      }

      const previousAcceptedSamples = attentionCalibrationRef.current.acceptedSamples;
      const attentionSample = createAttentionFrameSample({
        result,
        previousSample: previousAttentionSampleRef.current,
        baselineEAR: attentionCalibrationRef.current.baselineEAR,
      });
      attentionCalibrationRef.current = updateAttentionCalibration(
        attentionCalibrationRef.current,
        attentionSample,
      );
      previousAttentionSampleRef.current = attentionSample;

      const avgEAR = attentionSample.avgEAR;
      const gazeDeviation = attentionSample.gazeDeviation;
      const headPose = attentionSample.headPose;
      const headAway = attentionSample.headAway;
      const faceCenteredScore = attentionSample.faceCenteredScore;
      const faceBox = boundingBoxFromLandmarks(result.landmarks);
      const selectedFaceArea = attentionSample.selectedFaceArea;
      const faceDetectedScore = attentionSample.faceDetectedScore;
      const facePresentScore = result.facePresent ? 1 : 0;
      const inputQualityScore = attentionSample.inputQualityScore;
      const distanceState = evaluateDistanceState({
        faceArea: selectedFaceArea,
        faceCenteredScore,
        faceDetectedScore,
        facePresentScore,
        inputQualityScore,
      });
      const motionSnapshot =
        faceBox == null
          ? null
          : createMotionSnapshot({
              area: selectedFaceArea,
              box: faceBox,
              headPose,
              landmarks: result.landmarks,
              timestampMs: result.timestampMs,
            });
      const frameMotionState =
        motionSnapshot == null
          ? ({
              centerDelta: 0,
              headPoseDelta: 0,
              landmarkJitter: 0,
              level: 'moving',
              message: '움직임 기준을 잡을 수 없어요.',
              reasons: ['no_motion_snapshot'],
            } satisfies MotionEvaluation)
          : evaluateMotionState(previousMotionSnapshotRef.current, motionSnapshot);
      const anchorMotionState =
        motionSnapshot == null
          ? frameMotionState
          : evaluateMotionState(calibrationAnchorSnapshotRef.current, motionSnapshot);
      const motionState = stricterMotionState(frameMotionState, anchorMotionState);
      previousMotionSnapshotRef.current = motionSnapshot;
      updateFaceGuide({
        box: faceBox,
        facePresent: result.facePresent,
      });
      const sampleAccepted =
        attentionCalibrationRef.current.acceptedSamples > previousAcceptedSamples &&
        result.landmarksCount >= MIN_RECOGNITION_LANDMARKS &&
        distanceState.level !== 'far' &&
        motionState.level !== 'moving' &&
        !headAway;

      if (result.timestampMs - lastFaceDebugLoggedAtRef.current >= 1000) {
        console.warn('[student-app face-debug]', {
          acceptedSamples: attentionCalibrationRef.current.acceptedSamples,
          avgEAR,
          confidence: result.confidence,
          distanceLevel: distanceState.level,
          distanceReasons: distanceState.reasons,
          error: result.error ?? '',
          faceCount: result.faceCount,
          facePresent: result.facePresent,
          gazeDeviation,
          headAway,
          landmarksCount: result.landmarksCount,
          motionLevel: motionState.level,
          motionReasons: motionState.reasons,
          pluginStatus: result.pluginStatus,
          sampleAccepted,
        });
      }

      if (sampleAccepted) {
        const lastAcceptedAt = lastAcceptedSampleAtRef.current;
        if (
          lastAcceptedAt != null &&
          result.timestampMs - lastAcceptedAt > MAX_CALIBRATION_SAMPLE_GAP_MS
        ) {
          attentionCalibrationRef.current = createInitialAttentionCalibration();
          previousAttentionSampleRef.current = undefined;
          acceptedSamplesRef.current = 0;
          calibrationStartedAtRef.current = result.timestampMs;
          calibrationAnchorSnapshotRef.current = motionSnapshot;
        }
        const calibrationStartedAt =
          calibrationStartedAtRef.current ??
          attentionCalibrationRef.current.startedAtMs ??
          result.timestampMs;
        calibrationStartedAtRef.current = calibrationStartedAt;
        calibrationAnchorSnapshotRef.current ??= motionSnapshot;
        lastAcceptedSampleAtRef.current = result.timestampMs;
        acceptedSamplesRef.current = attentionCalibrationRef.current.acceptedSamples;
        const elapsedMs = result.timestampMs - calibrationStartedAt;
        updateFaceGuide({
          box: faceBox,
          facePresent: result.facePresent,
          progress: elapsedMs / CALIBRATION_MS,
          remainingSeconds: Math.ceil((CALIBRATION_MS - elapsedMs) / 1000),
        });
        updateStatusText(
          collectingStatusText({
            acceptedSamples: acceptedSamplesRef.current,
            distanceState,
            motionState,
          }),
        );

        if (
          isAttentionCalibrationReady(attentionCalibrationRef.current, result.timestampMs)
        ) {
          onRecognized({
            confidence: result.confidence,
            source: 'mediapipe',
          });
        }
        return;
      }

      const lastAcceptedAt = lastAcceptedSampleAtRef.current;
      if (
        lastAcceptedAt != null &&
        result.timestampMs - lastAcceptedAt > MAX_CALIBRATION_SAMPLE_GAP_MS
      ) {
        acceptedSamplesRef.current = 0;
        calibrationStartedAtRef.current = null;
        lastAcceptedSampleAtRef.current = null;
        calibrationAnchorSnapshotRef.current = null;
        attentionCalibrationRef.current = createInitialAttentionCalibration();
        previousAttentionSampleRef.current = undefined;
      }

      updateStatusText(
        result.facePresent
          ? `${firstBlockingReason({
              avgEAR,
              distanceState,
              gazeDeviation,
              headAway,
              motionState,
              result,
            })}`
          : '얼굴이 보이지 않아요. 화면 안으로 들어와 주세요.',
      );
    },
    [isRecognized, onRecognized, updateFaceGuide, updateStatusText],
  );

  const emitResult = useRunOnJS((result: MediaPipeFaceResult) => {
    handleResult(result);
  }, [handleResult]);

  const frameProcessor = useFrameProcessor(
    (frame: Frame) => {
      'worklet';

      if (nativePlugin == null) {
        emitResult({
          timestampMs: Date.now(),
          faceCount: 0,
          facePresent: false,
          confidence: 0,
          faces: [],
          landmarks: [],
          landmarksCount: 0,
          blendshapes: {},
          pluginStatus: 'native-unavailable',
          error: 'MediaPipe frame processor plugin is not registered.',
        });
        return;
      }

      runAtTargetFps(12, () => {
        'worklet';

        const now = Date.now();
        try {
          const nativeResult = nativePlugin.call(frame) as NativeFaceLandmarksResult | null;
          emitResult(
            toMediaPipeFaceResult({
              ...nativeResult,
              timestampMs: now,
              frameWidth: frame.width,
              frameHeight: frame.height,
            }),
          );
        } catch (error) {
          emitResult({
            timestampMs: now,
            faceCount: 0,
            facePresent: false,
            confidence: 0,
            faces: [],
            landmarks: [],
            landmarksCount: 0,
            blendshapes: {},
            pluginStatus: 'error',
            error: error instanceof Error ? error.message : 'MediaPipe frame processor failed.',
          });
        }
      });
    },
    [emitResult, nativePlugin],
  );

  const handleRequestPermission = useCallback(() => {
    requestPermission().catch(() => undefined);
  }, [requestPermission]);

  if (!hasPermission) {
    return (
      <View style={styles.fallback}>
        <Pressable onPress={handleRequestPermission} style={styles.permissionButton}>
          <Text style={styles.permissionButtonText}>카메라 허용하기</Text>
        </Pressable>
      </View>
    );
  }

  if (device == null) {
    return (
      <View style={styles.fallback}>
        <Text style={styles.statusText}>앞 카메라를 찾을 수 없어요</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Camera
        androidPreviewViewType="texture-view"
        device={device}
        frameProcessor={frameProcessor}
        isActive={!isRecognized}
        outputOrientation="preview"
        pixelFormat="yuv"
        resizeMode="cover"
        style={styles.camera}
      />
      {showStatus ? (
        <View style={styles.statusPill}>
          <Text style={styles.statusText}>
            {isRecognized ? '얼굴 확인이 끝났어요' : statusText}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#020617',
  },
  camera: {
    ...StyleSheet.absoluteFillObject,
  },
  fallback: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    backgroundColor: '#020617',
    justifyContent: 'center',
  },
  permissionButton: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 999,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  permissionButtonText: {
    color: '#111827',
    fontSize: 16,
    fontWeight: '800',
  },
  statusPill: {
    alignSelf: 'center',
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    borderColor: 'rgba(255, 255, 255, 0.28)',
    borderRadius: 999,
    borderWidth: 1,
    bottom: 120,
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 16,
    position: 'absolute',
  },
  statusText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0,
    textAlign: 'center',
  },
});
