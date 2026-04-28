import { useCallback, useEffect, useMemo, useState } from 'react';
import { NativeModules } from 'react-native';
import { Worklets, useRunOnJS } from 'react-native-worklets-core';
import {
  runAsync,
  type Frame,
  type FrameProcessorPlugin,
  VisionCameraProxy,
  useFrameProcessor,
} from 'react-native-vision-camera';

import type { MediaPipeFaceResult, MediaPipePluginStatus } from '../../../entities/concentration';
import type { CameraDebugSnapshot } from '../types/camera';

type MediaPipeFrameOutputParams = {
  enabled: boolean;
  onDrop: () => void;
  onResult: (result: MediaPipeFaceResult) => void;
  onStats: (stats: CameraDebugSnapshot) => void;
};

type NativeFaceLandmarksResult = {
  status?: MediaPipePluginStatus | string;
  accepted?: boolean;
  faceCount?: number;
  faces?: Array<{
    index?: number;
    landmarks?: Array<{ x?: number; y?: number; z?: number }>;
    blendshapes?: Record<string, number>;
    facialTransformationMatrix?: number[];
  }>;
  timestampMs?: number;
  inputTimestampMs?: number;
  frameWidth?: number;
  frameHeight?: number;
  error?: string;
  frameQuality?: {
    blurScore?: number;
    brightnessMean?: number;
    brightnessStd?: number;
    opticalFlowMean?: number;
    opticalFlowStd?: number;
    landmarkJitterScore?: number;
    occlusionScore?: number;
  };
};

type FaceLandmarksStatusModule = {
  getStatus?: () => Promise<'model-available' | 'model-unavailable'>;
};

type FrameProcessorPluginInitializer = {
  initFrameProcessorPlugin?: (
    name: string,
    options?: Record<string, unknown>,
  ) => FrameProcessorPlugin | undefined;
};

const statusModule = NativeModules.FaceLandmarksStatus as
  | FaceLandmarksStatusModule
  | undefined;

const toNumber = (value: unknown, fallback = 0): number => {
  'worklet';

  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
};

const pluginStatusFromNative = (
  status: string | undefined,
): MediaPipePluginStatus => {
  'worklet';

  switch (status) {
    case 'ok':
    case 'disabled':
    case 'native-unavailable':
    case 'model-unavailable':
    case 'no-image':
    case 'error':
    case 'initializing':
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
  return typeof neutral === 'number' ? Math.max(0.5, Math.min(1, neutral + 0.35)) : 0.85;
};

const toMediaPipeFaceResult = (
  nativeResult: NativeFaceLandmarksResult | null | undefined,
): MediaPipeFaceResult => {
  'worklet';

  const firstFace = nativeResult?.faces?.[0];
  const faces =
    nativeResult?.faces?.map((face, index) => ({
      index: face.index ?? index,
      landmarks:
        face.landmarks
          ?.filter(point => typeof point.x === 'number' && typeof point.y === 'number')
          .map(point => ({
            x: point.x ?? 0,
            y: point.y ?? 0,
            z: point.z,
          })) ?? [],
      blendshapes: face.blendshapes ?? {},
      facialTransformationMatrix: face.facialTransformationMatrix ?? [],
    })) ?? [];
  const landmarks = faces[0]?.landmarks ?? [];
  const blendshapes = firstFace?.blendshapes ?? {};
  const facePresent = (nativeResult?.faceCount ?? 0) > 0 && landmarks.length > 0;
  const facialTransformationMatrix = firstFace?.facialTransformationMatrix ?? [];

  return {
    status: pluginStatusFromNative(nativeResult?.status),
    timestampMs: nativeResult?.timestampMs ?? nativeResult?.inputTimestampMs ?? Date.now(),
    inputTimestampMs: nativeResult?.inputTimestampMs,
    accepted: nativeResult?.accepted,
    faceCount: nativeResult?.faceCount ?? 0,
    facePresent,
    confidence: confidenceFromBlendshapes(facePresent, blendshapes),
    faces,
    landmarks,
    landmarksCount: landmarks.length,
    blendshapes,
    facialTransformationMatrix,
    frameWidth: nativeResult?.frameWidth,
    frameHeight: nativeResult?.frameHeight,
    frameQuality: nativeResult?.frameQuality,
    pluginStatus: pluginStatusFromNative(nativeResult?.status),
    error: nativeResult?.error,
  };
};

export function useMediaPipeFaceLandmarkerOutput({
  enabled,
  onDrop,
  onResult,
  onStats,
}: MediaPipeFrameOutputParams) {
  const [modelStatus, setModelStatus] = useState<MediaPipePluginStatus>('initializing');

  useEffect(() => {
    let mounted = true;

    statusModule?.getStatus?.()
      .then(status => {
        if (mounted) {
          setModelStatus(status === 'model-available' ? 'initializing' : 'model-unavailable');
        }
      })
      .catch(() => {
        if (mounted) {
          setModelStatus('native-unavailable');
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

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

  const sendUnavailableResult = useCallback(() => {
    onResult({
      timestampMs: Date.now(),
      faceCount: 0,
      facePresent: false,
      confidence: 0,
      faces: [],
      landmarks: [],
      landmarksCount: 0,
      blendshapes: {},
      pluginStatus: modelStatus === 'model-unavailable'
        ? 'model-unavailable'
        : nativePlugin
          ? modelStatus
          : 'native-unavailable',
      error: nativePlugin
        ? modelStatus === 'model-unavailable'
          ? 'Missing face_landmarker.task'
          : undefined
        : 'VisionCamera v4 MediaPipe frame processor plugin is not registered.',
    });
  }, [modelStatus, nativePlugin, onResult]);

  const sendPluginErrorResult = useCallback((error: unknown) => {
    onResult({
      timestampMs: Date.now(),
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
  }, [onResult]);

  const emitStats = useRunOnJS((stats: CameraDebugSnapshot) => {
    onStats(stats);
  }, [onStats]);

  const emitResult = useRunOnJS((result: MediaPipeFaceResult) => {
    onResult(result);
  }, [onResult]);

  const emitUnavailableResult = useRunOnJS(() => {
    sendUnavailableResult();
  }, [sendUnavailableResult]);

  const emitPluginErrorResult = useRunOnJS((message: string) => {
    sendPluginErrorResult(new Error(message));
  }, [sendPluginErrorResult]);

  const emitDrop = useRunOnJS(() => {
    onDrop();
  }, [onDrop]);

  return useFrameProcessor((frame: Frame) => {
      'worklet';

      if (!enabled) {
        return;
      }

      const now = Date.now();

      try {
        runAsync(frame, () => {
        'worklet';

        try {
          emitStats({
            lastProcessedAt: now,
            pixelFormat: frame.pixelFormat,
            resolution: `${frame.width}x${frame.height}`,
          });

          if (nativePlugin == null) {
            emitUnavailableResult();
            return;
          }

          const nativeResult = nativePlugin.call(frame) as NativeFaceLandmarksResult | null;
          const result = toMediaPipeFaceResult({
            ...nativeResult,
            inputTimestampMs: nativeResult?.inputTimestampMs ?? nativeResult?.timestampMs,
            timestampMs: now,
            frameWidth: nativeResult?.frameWidth ?? toNumber(frame.width),
            frameHeight: nativeResult?.frameHeight ?? toNumber(frame.height),
          });
          emitResult(result);
        } catch (error) {
          emitPluginErrorResult(
            error instanceof Error ? error.message : 'MediaPipe frame processor failed.',
          );
          emitDrop();
        }
      });
      } catch (_error) {
        emitDrop();
      }
    },
    [
      enabled,
      emitDrop,
      emitPluginErrorResult,
      emitResult,
      emitStats,
      emitUnavailableResult,
      nativePlugin,
    ],
  );
}
