import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { createHttpAttentionUploadClient } from '../features/camera/services/attentionUploadClient';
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

type CameraFlowPhase = 'calibrating' | 'ready' | 'playing';

const CALIBRATION_MS = 6000;
const CALIBRATION_MIN_ACCEPTED_SAMPLES = 45;

export function CameraTestScreen(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const frontDevice = useCameraDevice('front');
  const backDevice = useCameraDevice('back');
  const device = frontDevice ?? backDevice;

  const [isActive, setIsActive] = useState(true);
  const [isProcessorEnabled, setIsProcessorEnabled] = useState(true);
  const [isPreviewReady, setIsPreviewReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [flowPhase, setFlowPhase] = useState<CameraFlowPhase>('calibrating');
  const [stats, setStats] = useState<CameraDebugStats>(initialStats);
  const [mediaPipeResult, setMediaPipeResult] = useState<MediaPipeFaceResult>(
    initialMediaPipeResult,
  );
  const attentionUploadClient = useMemo(() => createHttpAttentionUploadClient(), []);
  const attentionAggregator = useAttentionWindowAggregator(
    undefined,
    attentionUploadClient,
    { windowsEnabled: flowPhase === 'playing' },
  );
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

  const frameProcessor = useMediaPipeFaceLandmarkerOutput({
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

  const handleStartGame = useCallback(() => {
    if (attentionAggregator.isCalibrationReady) {
      setFlowPhase('playing');
    }
  }, [attentionAggregator.isCalibrationReady]);

  useEffect(() => {
    if (flowPhase === 'calibrating' && attentionAggregator.isCalibrationReady) {
      setFlowPhase('ready');
    }
  }, [attentionAggregator.isCalibrationReady, flowPhase]);

  const calibrationStartedAt = attentionAggregator.calibrationState.startedAtMs;
  const calibrationUpdatedAt =
    attentionAggregator.calibrationState.updatedAtMs ??
    attentionAggregator.latestSample?.timestampMs ??
    null;
  const calibrationElapsedMs =
    calibrationStartedAt == null || calibrationUpdatedAt == null
      ? 0
      : Math.max(0, calibrationUpdatedAt - calibrationStartedAt);
  const calibrationProgress = Math.min(1, calibrationElapsedMs / CALIBRATION_MS);
  const acceptedSamples =
    attentionAggregator.calibrationState.acceptedSamples;
  const sampleProgress = Math.min(
    1,
    acceptedSamples / CALIBRATION_MIN_ACCEPTED_SAMPLES,
  );
  const calibrationCompletion = Math.min(calibrationProgress, sampleProgress);
  const calibrationStatusText =
    flowPhase === 'playing'
      ? 'Game running. Attention upload is active.'
      : flowPhase === 'ready'
        ? 'Face calibration complete. Start the game when ready.'
        : mediaPipeResult.facePresent
          ? 'Keep your face centered until calibration completes.'
          : 'Move your face into the camera frame.';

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
        frameProcessor={frameProcessor}
        isActive={isActive}
        onError={error => setCameraError(error.message)}
        onPreviewStarted={() => setIsPreviewReady(true)}
      />

      <View style={[styles.flowPanel, { top: insets.top + 16 }]}>
        <Text style={styles.flowEyebrow}>
          {flowPhase === 'playing' ? 'GAME' : 'CALIBRATION'}
        </Text>
        <Text style={styles.flowTitle}>
          {flowPhase === 'playing'
            ? 'Attention tracking active'
            : 'Face check before game'}
        </Text>
        <Text style={styles.flowDescription}>{calibrationStatusText}</Text>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${calibrationCompletion * 100}%` },
            ]}
          />
        </View>
        <Text style={styles.flowMeta}>
          {(calibrationElapsedMs / 1000).toFixed(1)}s / 6.0s · samples{' '}
          {acceptedSamples} / {CALIBRATION_MIN_ACCEPTED_SAMPLES}
        </Text>
      </View>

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
        topInset={insets.top + 150}
      />

      <View style={[styles.controls, { paddingBottom: insets.bottom + 20 }]}>
        {flowPhase === 'ready' ? (
          <Pressable
            onPress={handleStartGame}
            style={[styles.actionButton, styles.primaryButton]}>
            <Text style={styles.primaryButtonText}>Start Game</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={toggleCamera}
            style={[styles.actionButton, styles.primaryButton]}>
            <Text style={styles.primaryButtonText}>
              {isActive ? 'Pause Camera' : 'Start Camera'}
            </Text>
          </Pressable>
        )}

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
  flowDescription: {
    color: '#cbd5e1',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
  },
  flowEyebrow: {
    color: '#67e8f9',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0,
  },
  flowMeta: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 8,
  },
  flowPanel: {
    backgroundColor: 'rgba(2, 6, 23, 0.88)',
    borderColor: 'rgba(103, 232, 249, 0.34)',
    borderRadius: 8,
    borderWidth: 1,
    left: 16,
    padding: 14,
    position: 'absolute',
    right: 16,
    zIndex: 2,
  },
  flowTitle: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 3,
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
  progressFill: {
    backgroundColor: '#22d3ee',
    borderRadius: 999,
    height: '100%',
  },
  progressTrack: {
    backgroundColor: 'rgba(148, 163, 184, 0.28)',
    borderRadius: 999,
    height: 8,
    marginTop: 12,
    overflow: 'hidden',
    width: '100%',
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
