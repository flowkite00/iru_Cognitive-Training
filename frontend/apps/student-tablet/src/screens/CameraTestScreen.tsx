import React, { useCallback, useRef, useState } from 'react';
import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCameraDevice } from 'react-native-vision-camera';

import {
  type MediaPipeFaceResult,
} from '../entities/concentration';
import { CameraOverlay } from '../features/camera/components/CameraOverlay';
import { CameraPreview } from '../features/camera/components/CameraPreview';
import { useMediaPipeFaceLandmarkerOutput } from '../features/camera/frame-processors/useMediaPipeFaceLandmarkerOutput';
import { useCameraAccess } from '../features/camera/hooks/useCameraAccess';
import { useAttentionWindowAggregator } from '../features/camera/model/useAttentionWindowAggregator';
import type {
  CameraDebugSnapshot,
  CameraDebugStats,
  CameraRuntimeStatus,
} from '../features/camera/types/camera';

const initialStats: CameraDebugStats = {
  droppedFrames: 0,
  frameCount: 0,
  lastProcessedAt: null,
  pixelFormat: 'yuv',
  resolution: 'pending',
};

const initialMediaPipeResult: MediaPipeFaceResult = {
  timestampMs: Date.now(),
  faceCount: 0,
  facePresent: false,
  confidence: 0,
  faces: [],
  landmarks: [],
  landmarksCount: 0,
  blendshapes: {},
  pluginStatus: 'initializing',
};

export function CameraTestScreen(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const frontDevice = useCameraDevice('front');
  const backDevice = useCameraDevice('back');
  const device = frontDevice ?? backDevice;

  const [isActive, setIsActive] = useState(true);
  const [isProcessorEnabled, setIsProcessorEnabled] = useState(true);
  const [isPreviewReady, setIsPreviewReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [stats, setStats] = useState<CameraDebugStats>(initialStats);
  const [mediaPipeResult, setMediaPipeResult] = useState<MediaPipeFaceResult>(
    initialMediaPipeResult,
  );
  const attentionAggregator = useAttentionWindowAggregator();
  const frameCounterRef = useRef(0);
  const lastUiSyncAtRef = useRef(0);

  const { canRequestPermission, hasPermission, requestPermission, status } =
    useCameraAccess();

  const handleStats = useCallback(
    (nextStats: CameraDebugSnapshot) => {
      frameCounterRef.current += 1;

      if (nextStats.lastProcessedAt - lastUiSyncAtRef.current < 500) {
        return;
      }

      lastUiSyncAtRef.current = nextStats.lastProcessedAt;
      setStats(current => ({
        ...current,
        ...nextStats,
        frameCount: frameCounterRef.current,
      }));
    },
    [],
  );

  const handleDrop = useCallback(() => {
    setStats(current => ({
      ...current,
      droppedFrames: current.droppedFrames + 1,
    }));
  }, []);

  const handleMediaPipeResult = useCallback((result: MediaPipeFaceResult) => {
    attentionAggregator.handleMediaPipeResult(result);
    setMediaPipeResult(result);
  }, [attentionAggregator]);

  const frameOutput = useMediaPipeFaceLandmarkerOutput({
    enabled: hasPermission && isProcessorEnabled && isActive,
    onDrop: handleDrop,
    onResult: handleMediaPipeResult,
    onStats: handleStats,
  });

  const runtimeStatus: CameraRuntimeStatus = !hasPermission
    ? 'permission-denied'
    : device == null
      ? 'no-device'
      : 'ready';

  const handleRequestPermission = useCallback(() => {
    requestPermission().catch(() => undefined);
  }, [requestPermission]);

  const handleOpenSettings = useCallback(() => {
    Linking.openSettings().catch(() => undefined);
  }, []);

  const toggleCamera = useCallback(() => {
    setIsActive(current => !current);
  }, []);

  const toggleProcessor = useCallback(() => {
    setIsProcessorEnabled(current => !current);
  }, []);

  if (!hasPermission || device == null) {
    return (
      <View style={styles.centeredScreen}>
        <Text style={styles.title}>Student Tablet Camera Test</Text>
        <Text style={styles.description}>
          {runtimeStatus === 'permission-denied'
            ? 'Camera permission is required. Allow access so we can bootstrap front-camera based concentration estimation.'
            : 'No usable camera device was found. For VisionCamera validation, a physical Android tablet is recommended over an emulator.'}
        </Text>
        <Text style={styles.helperText}>Permission status: {status}</Text>
        <View style={styles.buttonRow}>
          {canRequestPermission ? (
            <Pressable
              onPress={handleRequestPermission}
              style={[styles.actionButton, styles.primaryButton]}>
              <Text style={styles.primaryButtonText}>Request Permission</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={handleOpenSettings}
              style={[styles.actionButton, styles.primaryButton]}>
              <Text style={styles.primaryButtonText}>Open Settings</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraPreview
        device={device}
        frameOutput={frameOutput}
        isActive={isActive}
        onError={error => setCameraError(error.message)}
        onPreviewStarted={() => setIsPreviewReady(true)}
      />

      <CameraOverlay
        cameraError={cameraError}
        deviceName={device.name}
        isActive={isActive}
        isPreviewReady={isPreviewReady}
        isProcessorEnabled={isProcessorEnabled}
        mediaPipeResult={mediaPipeResult}
        permissionStatus={status}
        runtimeStatus={runtimeStatus}
        attentionSample={attentionAggregator.latestSample}
        latestWindow={attentionAggregator.latestWindow}
        bufferStatus={attentionAggregator.bufferStatus}
        stats={stats}
        topInset={insets.top}
      />

      <View style={[styles.controls, { paddingBottom: insets.bottom + 20 }]}>
        <Pressable
          onPress={toggleCamera}
          style={[styles.actionButton, styles.primaryButton]}>
          <Text style={styles.primaryButtonText}>
            {isActive ? 'Pause Camera' : 'Start Camera'}
          </Text>
        </Pressable>

        <Pressable
          onPress={toggleProcessor}
          style={[styles.actionButton, styles.secondaryButton]}>
          <Text style={styles.secondaryButtonText}>
            {isProcessorEnabled ? 'Disable Processor' : 'Enable Processor'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  actionButton: {
    alignItems: 'center',
    borderRadius: 18,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: 20,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  centeredScreen: {
    backgroundColor: '#050816',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  container: {
    backgroundColor: '#050816',
    flex: 1,
  },
  controls: {
    bottom: 0,
    flexDirection: 'row',
    gap: 12,
    left: 0,
    paddingHorizontal: 16,
    position: 'absolute',
    right: 0,
  },
  description: {
    color: '#ccd6f6',
    fontSize: 16,
    lineHeight: 24,
    marginTop: 12,
  },
  helperText: {
    color: '#7f8aa3',
    fontSize: 14,
    marginTop: 12,
  },
  primaryButton: {
    backgroundColor: '#2dd4bf',
    flex: 1,
  },
  primaryButtonText: {
    color: '#06202b',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    flex: 1,
  },
  secondaryButtonText: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '600',
  },
  title: {
    color: '#f8fafc',
    fontSize: 28,
    fontWeight: '700',
  },
});
