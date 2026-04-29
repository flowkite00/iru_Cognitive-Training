import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  Camera,
  runAsync,
  runAtTargetFps,
  useCameraDevice,
  useCameraPermission,
  useFrameProcessor,
  VisionCameraProxy,
  type Frame,
  type FrameProcessorPlugin,
} from 'react-native-vision-camera';
import { useRunOnJS } from 'react-native-worklets-core';

import type {
  TrainingAreaId,
  TrainingGameId,
} from '@/src/entities/training-game';
import type { LearningSessionId } from '@/src/features/session-flow/types';

import type {
  MediaPipeFaceResult,
  MediaPipePluginStatus,
  NormalizedLandmark,
} from '../model/types';
import {
  useAttentionMonitor,
} from '../model/useAttentionMonitor';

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
  payloadJson?: string;
  status?: string;
  timestampMs?: number;
};

type FrameProcessorPluginInitializer = {
  initFrameProcessorPlugin?: (
    name: string,
    options?: Record<string, unknown>,
  ) => FrameProcessorPlugin | undefined;
};

type AttentionCameraLayerProps = {
  areaId: TrainingAreaId;
  gameId: TrainingGameId;
  isActive: boolean;
  sessionId: LearningSessionId;
};

const ATTENTION_MONITORING_FPS = 4;
const SHOW_ATTENTION_DEBUG_BADGE = false;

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

const toMediaPipeFaceResult = (
  nativeResult: NativeFaceLandmarksResult | null | undefined,
): MediaPipeFaceResult => {
  'worklet';

  const parsedResult =
    typeof nativeResult?.payloadJson === 'string'
      ? (JSON.parse(nativeResult.payloadJson) as NativeFaceLandmarksResult)
      : nativeResult;
  const faces =
    parsedResult?.faces?.map((face, index) => ({
      index,
      landmarks:
        face.landmarks
          ?.filter(point => typeof point.x === 'number' && typeof point.y === 'number')
          .map(point => ({
            x: point.x ?? 0,
            y: point.y ?? 0,
            z: point.z,
          } satisfies NormalizedLandmark)) ?? [],
      blendshapes: face.blendshapes ?? {},
      facialTransformationMatrix: face.facialTransformationMatrix ?? [],
    })) ?? [];
  const firstFace = faces[0];
  const landmarks = firstFace?.landmarks ?? [];
  const blendshapes = firstFace?.blendshapes ?? {};
  const facePresent = (parsedResult?.faceCount ?? 0) > 0 && landmarks.length > 0;
  const pluginStatus = pluginStatusFromNative(parsedResult?.status);

  return {
    timestampMs: parsedResult?.timestampMs ?? Date.now(),
    inputTimestampMs: parsedResult?.inputTimestampMs,
    faceCount: parsedResult?.faceCount ?? 0,
    facePresent,
    confidence: confidenceFromBlendshapes(facePresent, blendshapes),
    faces,
    landmarks,
    landmarksCount: landmarks.length,
    blendshapes,
    facialTransformationMatrix: firstFace?.facialTransformationMatrix,
    frameHeight: parsedResult?.frameHeight,
    frameQuality: parsedResult?.frameQuality,
    frameWidth: parsedResult?.frameWidth,
    pluginStatus,
    status: pluginStatus,
    error: parsedResult?.error,
  };
};

export function AttentionCameraLayer({
  areaId,
  gameId,
  isActive,
  sessionId,
}: AttentionCameraLayerProps) {
  const device = useCameraDevice('front');
  const { hasPermission } = useCameraPermission();
  const {
    displayStatus,
    handleMediaPipeResult,
    inferenceSource,
    isCalibrationReady,
    latestSample,
    lowEarDurationMs,
    modelPredictionLabel,
    modelUsedFeatureCount,
    runtimeStatus,
    sampleCount,
    sessionBufferSampleCount,
    sessionWindowCount,
    windowAttentionState,
  } = useAttentionMonitor({
    areaId,
    gameId,
    sessionId,
  });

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

  const emitResult = useRunOnJS((result: MediaPipeFaceResult) => {
    handleMediaPipeResult(result);
  }, [handleMediaPipeResult]);

  const emitUnavailable = useRunOnJS(() => {
    handleMediaPipeResult({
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
  }, [handleMediaPipeResult]);

  const frameProcessor = useFrameProcessor(
    (frame: Frame) => {
      'worklet';

      if (!isActive) {
        return;
      }

      if (nativePlugin == null) {
        emitUnavailable();
        return;
      }

      runAtTargetFps(ATTENTION_MONITORING_FPS, () => {
        'worklet';

        runAsync(frame, () => {
          'worklet';

          const nativeResult = nativePlugin.call(frame) as NativeFaceLandmarksResult | null;
          emitResult(
            toMediaPipeFaceResult({
              ...nativeResult,
              timestampMs: Date.now(),
              frameWidth: nativeResult?.frameWidth ?? frame.width,
              frameHeight: nativeResult?.frameHeight ?? frame.height,
            }),
          );
        });
      });
    },
    [emitResult, emitUnavailable, isActive, nativePlugin],
  );

  const shouldRender = hasPermission && device != null;

  if (!shouldRender) {
    return null;
  }

  return (
    <View pointerEvents="none" style={styles.container}>
      <Camera
        androidPreviewViewType="texture-view"
        device={device}
        frameProcessor={frameProcessor}
        isActive={isActive}
        outputOrientation="preview"
        pixelFormat="rgb"
        resizeMode="cover"
        style={styles.camera}
      />
      {SHOW_ATTENTION_DEBUG_BADGE ? (
      <View style={styles.badge}>
        <Text style={styles.badgeTitle}>ATTENTION {displayStatus}</Text>
        <Text style={styles.badgeText}>
          window: {windowAttentionState ?? '-'} / frame: {latestSample?.attentionState ?? '-'}
        </Text>
        <Text style={styles.badgeText}>
          runtime: {runtimeStatus} / source: {inferenceSource}
        </Text>
        <Text style={styles.badgeText}>
          model: {modelPredictionLabel ?? '-'} / features: {modelUsedFeatureCount ?? '-'}
        </Text>
        <Text style={styles.badgeText}>
          score: {latestSample?.engagementScore ?? '-'} / samples: {sampleCount}
        </Text>
        <Text style={styles.badgeText}>
          buffer: {sessionBufferSampleCount} / windows: {sessionWindowCount}
        </Text>
        <Text style={styles.badgeText}>lowEAR: {lowEarDurationMs}ms</Text>
        <Text style={styles.badgeText}>
          face: {latestSample?.facePresent ? 'yes' : 'no'} / calib:{' '}
          {isCalibrationReady ? 'ready' : 'collecting'}
        </Text>
      </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
    zIndex: 60,
  },
  camera: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0,
  },
  badge: {
    backgroundColor: 'rgba(17, 24, 39, 0.86)',
    borderColor: 'rgba(255, 255, 255, 0.32)',
    borderRadius: 8,
    borderWidth: 1,
    bottom: 12,
    left: 12,
    maxWidth: 260,
    paddingHorizontal: 10,
    paddingVertical: 8,
    position: 'absolute',
  },
  badgeText: {
    color: '#e5e7eb',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 15,
  },
  badgeTitle: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 16,
    marginBottom: 2,
  },
});
