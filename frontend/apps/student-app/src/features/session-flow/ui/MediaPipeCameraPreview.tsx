import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Camera,
  runAsync,
  useCameraDevice,
  useCameraPermission,
  useFrameProcessor,
  VisionCameraProxy,
  type Frame,
  type FrameProcessorPlugin,
} from 'react-native-vision-camera';
import { useRunOnJS } from 'react-native-worklets-core';

type MediaPipeFaceResult = {
  confidence: number;
  error?: string;
  faceCount: number;
  facePresent: boolean;
  facialTransformationMatrix?: number[];
  landmarks: NormalizedLandmark[];
  landmarksCount: number;
  pluginStatus: MediaPipePluginStatus;
  timestampMs: number;
};

type MediaPipePluginStatus =
  | 'disabled'
  | 'error'
  | 'initializing'
  | 'model-unavailable'
  | 'native-unavailable'
  | 'no-image'
  | 'ok';

type NativeFaceLandmarksResult = {
  error?: string;
  faceCount?: number;
  faces?: Array<{
    blendshapes?: Record<string, number>;
    facialTransformationMatrix?: number[];
    landmarks?: Array<{ x?: number; y?: number; z?: number }>;
  }>;
  status?: string;
  timestampMs?: number;
  payloadJson?: string;
};

type NormalizedLandmark = {
  x: number;
  y: number;
  z?: number;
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

type FrameProcessorPluginInitializer = {
  initFrameProcessorPlugin?: (
    name: string,
    options?: Record<string, unknown>,
  ) => FrameProcessorPlugin | undefined;
};

type MediaPipeCameraPreviewProps = {
  isRecognized: boolean;
  onRecognized: (result: { confidence: number; source: 'mediapipe' }) => void;
};

const RECOGNITION_CONFIDENCE_THRESHOLD = 0.65;
const CALIBRATION_MS = 6000;
const CALIBRATION_MIN_ACCEPTED_SAMPLES = 45;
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

const firstBlockingReason = ({
  avgEAR,
  distanceState,
  gazeDeviation,
  headAway,
  result,
}: {
  avgEAR: number | null;
  distanceState: DistanceEvaluation;
  gazeDeviation: number | null;
  headAway: boolean;
  result: MediaPipeFaceResult;
}): string => {
  if (!result.facePresent) {
    return '얼굴을 화면에 맞춰주세요.';
  }
  if (result.landmarksCount < MIN_RECOGNITION_LANDMARKS) {
    return `얼굴 특징점을 찾는 중이에요. ${result.landmarksCount}/${MIN_RECOGNITION_LANDMARKS}`;
  }
  if (distanceState.level === 'far') {
    return `${distanceState.message} area ${distanceState.reasons.includes('face_too_small') ? '작음' : '확인'}`;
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

const toMediaPipeFaceResult = (
  nativeResult: NativeFaceLandmarksResult | null | undefined,
): MediaPipeFaceResult => {
  'worklet';

  const parsedResult =
    typeof nativeResult?.payloadJson === 'string'
      ? (JSON.parse(nativeResult.payloadJson) as NativeFaceLandmarksResult)
      : nativeResult;
  const firstFace = parsedResult?.faces?.[0];
  const landmarks =
    firstFace?.landmarks?.filter(
      point => typeof point.x === 'number' && typeof point.y === 'number',
    ).map(point => ({
      x: point.x ?? 0,
      y: point.y ?? 0,
      z: point.z,
    })) ?? [];
  const facePresent = (parsedResult?.faceCount ?? 0) > 0 && landmarks.length > 0;
  const blendshapes = firstFace?.blendshapes ?? {};

  return {
    timestampMs: parsedResult?.timestampMs ?? Date.now(),
    faceCount: parsedResult?.faceCount ?? 0,
    facePresent,
    facialTransformationMatrix: firstFace?.facialTransformationMatrix,
    confidence: confidenceFromBlendshapes(facePresent, blendshapes),
    landmarks,
    landmarksCount: landmarks.length,
    pluginStatus: pluginStatusFromNative(parsedResult?.status),
    error: parsedResult?.error,
  };
};

export function MediaPipeCameraPreview({
  isRecognized,
  onRecognized,
}: MediaPipeCameraPreviewProps) {
  const device = useCameraDevice('front');
  const { hasPermission, requestPermission } = useCameraPermission();
  const [statusText, setStatusText] = useState('Initializing camera');
  const acceptedSamplesRef = useRef(0);
  const calibrationStartedAtRef = useRef<number | null>(null);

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

  const handleResult = useCallback(
    (result: MediaPipeFaceResult) => {
      if (isRecognized) {
        return;
      }

      if (result.pluginStatus !== 'ok') {
        acceptedSamplesRef.current = 0;
        calibrationStartedAtRef.current = null;
        setStatusText(result.error ?? `MediaPipe status: ${result.pluginStatus}`);
        return;
      }

      const leftEAR = result.facePresent ? calculateEAR(result.landmarks, LEFT_EYE) : null;
      const rightEAR = result.facePresent ? calculateEAR(result.landmarks, RIGHT_EYE) : null;
      const avgEAR =
        leftEAR != null && rightEAR != null ? (leftEAR + rightEAR) / 2 : null;
      const gazeDeviation = result.facePresent
        ? gazeDeviationFromIris(result.landmarks)
        : null;
      const headPose = headPoseFromMatrix(result.facialTransformationMatrix);
      const headAway = isHeadAway(headPose);
      const faceCenteredScore = faceCenteredScoreFromLandmarks(result.landmarks);
      const faceBox = boundingBoxFromLandmarks(result.landmarks);
      const selectedFaceArea = faceBox == null ? 0 : faceBox.width * faceBox.height;
      const faceDetectedScore = result.facePresent ? 100 : 0;
      const facePresentScore = result.facePresent ? 1 : 0;
      const inputQualityScore = inputQualityScoreFromMetrics({
        faceCenteredScore,
        faceDetectedScore,
      });
      const distanceState = evaluateDistanceState({
        faceArea: selectedFaceArea,
        faceCenteredScore,
        faceDetectedScore,
        facePresentScore,
        inputQualityScore,
      });
      const sampleAccepted =
        result.facePresent &&
        result.landmarksCount >= MIN_RECOGNITION_LANDMARKS &&
        result.confidence >= RECOGNITION_CONFIDENCE_THRESHOLD &&
        avgEAR != null &&
        avgEAR >= MIN_ACCEPTED_EAR &&
        gazeDeviation != null &&
        gazeDeviation <= MAX_ACCEPTED_GAZE_DEVIATION &&
        distanceState.level !== 'far' &&
        !headAway;

      if (sampleAccepted) {
        calibrationStartedAtRef.current ??= result.timestampMs;
        acceptedSamplesRef.current += 1;
        const elapsedMs = result.timestampMs - calibrationStartedAtRef.current;
        const distancePrefix = distanceState.level === 'warn' ? '거리 주의 · ' : '';
        setStatusText(
          `${distancePrefix}등록 중 ${(elapsedMs / 1000).toFixed(1)}/6.0초 · 샘플 ${acceptedSamplesRef.current}/${CALIBRATION_MIN_ACCEPTED_SAMPLES}`,
        );

        if (
          elapsedMs >= CALIBRATION_MS &&
          acceptedSamplesRef.current >= CALIBRATION_MIN_ACCEPTED_SAMPLES
        ) {
          onRecognized({
            confidence: result.confidence,
            source: 'mediapipe',
          });
        }
        return;
      }

      setStatusText(
        result.facePresent
          ? `${firstBlockingReason({
              avgEAR,
              distanceState,
              gazeDeviation,
              headAway,
              result,
            })} · 샘플 ${acceptedSamplesRef.current}/${CALIBRATION_MIN_ACCEPTED_SAMPLES} · 중앙 ${faceCenteredScore} · 거리 ${selectedFaceArea.toFixed(3)}`
          : '얼굴을 찾는 중이에요.',
      );
    },
    [isRecognized, onRecognized],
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
          landmarks: [],
          landmarksCount: 0,
          pluginStatus: 'native-unavailable',
          error: 'MediaPipe frame processor plugin is not registered.',
        });
        return;
      }

      runAsync(frame, () => {
        'worklet';

        const nativeResult = nativePlugin.call(frame) as NativeFaceLandmarksResult | null;
        emitResult(
          toMediaPipeFaceResult({
            ...nativeResult,
            timestampMs: Date.now(),
          }),
        );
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
          <Text style={styles.permissionButtonText}>Camera Permission</Text>
        </Pressable>
      </View>
    );
  }

  if (device == null) {
    return (
      <View style={styles.fallback}>
        <Text style={styles.statusText}>No front camera</Text>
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
        pixelFormat="rgb"
        resizeMode="cover"
        style={styles.camera}
      />
      <View style={styles.statusPill}>
        <Text style={styles.statusText}>
          {isRecognized ? 'Face recognized' : statusText}
        </Text>
      </View>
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
