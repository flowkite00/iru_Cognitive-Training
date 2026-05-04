import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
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
  difficultyLevel?: number | null;
  gameId: TrainingGameId;
  isActive: boolean;
  sessionId: LearningSessionId;
};

const ATTENTION_MONITORING_FPS = 4;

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
  difficultyLevel,
  gameId,
  isActive,
  sessionId,
}: AttentionCameraLayerProps) {
  const device = useCameraDevice('front');
  const { hasPermission } = useCameraPermission();
  const { handleMediaPipeResult } = useAttentionMonitor({
    areaId,
    difficultyLevel,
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

        const now = Date.now();
        try {
          const nativeResult = nativePlugin.call(frame) as NativeFaceLandmarksResult | null;
          emitResult(
            toMediaPipeFaceResult({
              ...nativeResult,
              timestampMs: now,
              frameWidth: nativeResult?.frameWidth ?? frame.width,
              frameHeight: nativeResult?.frameHeight ?? frame.height,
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
        pixelFormat="yuv"
        resizeMode="cover"
        style={styles.camera}
      />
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
});
