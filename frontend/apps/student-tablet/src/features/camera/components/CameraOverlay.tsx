import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type {
  AttentionFrameSample,
  AttentionWindowPayload,
  MediaPipeFaceResult,
} from '../../../entities/concentration';
import type { AttentionBufferStatus } from '../model/useAttentionWindowAggregator';
import type {
  CameraDebugStats,
  CameraRuntimeStatus,
} from '../types/camera';

type CameraOverlayProps = {
  cameraError: string | null;
  deviceName: string;
  isActive: boolean;
  isPreviewReady: boolean;
  isProcessorEnabled: boolean;
  mediaPipeResult: MediaPipeFaceResult;
  permissionStatus: string;
  runtimeStatus: CameraRuntimeStatus;
  attentionSample: AttentionFrameSample | null;
  latestWindow: AttentionWindowPayload | null;
  bufferStatus: AttentionBufferStatus;
  stats: CameraDebugStats;
  topInset: number;
};

export function CameraOverlay({
  cameraError,
  deviceName,
  isActive,
  isPreviewReady,
  isProcessorEnabled,
  mediaPipeResult,
  permissionStatus,
  runtimeStatus,
  attentionSample,
  latestWindow,
  bufferStatus,
  stats,
  topInset,
}: CameraOverlayProps): React.JSX.Element {
  const lastProcessedAt = stats.lastProcessedAt
    ? new Date(stats.lastProcessedAt).toLocaleTimeString()
    : 'waiting';
  const mediaPipeHint =
    mediaPipeResult.pluginStatus === 'model-unavailable'
      ? 'Add face_landmarker.task to android/app/src/main/assets.'
      : mediaPipeResult.pluginStatus === 'native-unavailable'
        ? 'VisionCamera frame processor bridge is not available in this build.'
        : mediaPipeResult.pluginStatus === 'ok'
          ? 'Native MediaPipe plugin is active on this device.'
          : mediaPipeResult.pluginStatus === 'initializing'
            ? 'Native plugin is initializing.'
            : null;

  return (
    <View style={[styles.wrapper, { paddingTop: topInset + 12 }]}>
      <Text style={styles.heading}>Camera Test Screen</Text>
      <View style={styles.card}>
        <Text style={styles.row}>permission: {permissionStatus}</Text>
        <Text style={styles.row}>runtime: {runtimeStatus}</Text>
        <Text style={styles.row}>device: {deviceName}</Text>
        <Text style={styles.row}>preview: {isPreviewReady ? 'ready' : 'loading'}</Text>
        <Text style={styles.row}>camera: {isActive ? 'active' : 'paused'}</Text>
        <Text style={styles.row}>
          processor: {isProcessorEnabled ? 'enabled' : 'disabled'}
        </Text>
        <Text style={styles.row}>frames: {stats.frameCount}</Text>
        <Text style={styles.row}>dropped: {stats.droppedFrames}</Text>
        <Text style={styles.row}>resolution: {stats.resolution}</Text>
        <Text style={styles.row}>pixelFormat: {stats.pixelFormat}</Text>
        <Text style={styles.row}>lastProcessed: {lastProcessedAt}</Text>
        <Text style={styles.section}>Android MediaPipe native</Text>
        <Text style={styles.row}>mediaPipeStatus: {mediaPipeResult.pluginStatus}</Text>
        <Text style={styles.row}>
          modelStatus:{' '}
          {mediaPipeResult.pluginStatus === 'model-unavailable'
            ? 'model-unavailable'
            : mediaPipeResult.pluginStatus === 'native-unavailable'
              ? 'unknown'
              : 'ready-or-loading'}
        </Text>
        <Text style={styles.row}>
          facePresent: {mediaPipeResult.facePresent ? 'true' : 'false'}
        </Text>
        <Text style={styles.row}>faceCount: {mediaPipeResult.faceCount}</Text>
        <Text style={styles.row}>
          confidence: {Math.round(mediaPipeResult.confidence * 100)}%
        </Text>
        <Text style={styles.row}>landmarksCount: {mediaPipeResult.landmarksCount}</Text>
        {mediaPipeHint ? (
          <Text style={[styles.row, styles.hintText]}>{mediaPipeHint}</Text>
        ) : null}
        <Text style={styles.section}>Frame attention</Text>
        <Text style={styles.row}>avgEAR: {formatMetric(attentionSample?.avgEAR)}</Text>
        <Text style={styles.row}>
          baselineEAR: {formatMetric(attentionSample?.baselineEAR)}
        </Text>
        <Text style={styles.row}>earRatio: {formatMetric(attentionSample?.earRatio)}</Text>
        <Text style={styles.row}>
          gazeDeviation: {formatMetric(attentionSample?.gazeDeviation)}
        </Text>
        <Text style={styles.row}>
          headPose: p={formatMetric(attentionSample?.headPose.pitch, 1)} y=
          {formatMetric(attentionSample?.headPose.yaw, 1)} r=
          {formatMetric(attentionSample?.headPose.roll, 1)}
        </Text>
        <Text style={styles.row}>
          eyeOpenScore: {attentionSample?.eyeOpenScore ?? 0}
        </Text>
        <Text style={styles.row}>
          gazeCenterScore: {attentionSample?.gazeCenterScore ?? 0}
        </Text>
        <Text style={styles.row}>
          facePresentScore: {attentionSample?.faceDetectedScore ?? 0}
        </Text>
        <Text style={styles.row}>
          inputQualityScore: {attentionSample?.inputQualityScore ?? 0}
        </Text>
        <Text style={styles.row}>
          blurScore: {formatMetric(attentionSample?.blurScore)}
        </Text>
        <Text style={styles.row}>
          opticalFlowMean: {formatMetric(attentionSample?.opticalFlowMean)}
        </Text>
        <Text style={styles.row}>
          landmarkJitter: {formatMetric(attentionSample?.landmarkJitterScore)}
        </Text>
        <Text style={styles.row}>
          engagementScore: {attentionSample?.engagementScore ?? 0}
        </Text>
        <Text style={[styles.row, styles.stateText]}>
          attentionState: {attentionSample?.attentionState ?? 'AWAY'}
        </Text>
        <Text style={styles.row}>
          reasonCodes: {attentionSample?.reasonCodes.join(', ') || 'none'}
        </Text>
        <Text style={styles.section}>1s window</Text>
        <Text style={styles.row}>
          window: {latestWindow?.window_started_at ?? 'waiting'} -{' '}
          {latestWindow?.window_ended_at ?? 'waiting'}
        </Text>
        <Text style={styles.row}>
          gazeCenterRatio: {formatMetric(latestWindow?.gaze_center_ratio)}
        </Text>
        <Text style={styles.row}>
          faceDetectedRatio: {formatMetric(latestWindow?.face_detected_ratio)}
        </Text>
        <Text style={styles.row}>
          lowEarDurationMs: {latestWindow?.low_ear_duration_ms ?? 0}
        </Text>
        <Text style={styles.row}>
          headPoseAwayDurationMs: {latestWindow?.head_pose_away_duration_ms ?? 0}
        </Text>
        <Text style={styles.row}>
          avgInputQuality: {formatMetric(latestWindow?.avg_input_quality_score)}
        </Text>
        <Text style={styles.row}>
          avgBlurScore: {formatMetric(latestWindow?.avg_blur_score)}
        </Text>
        <Text style={styles.row}>
          avgOpticalFlow: {formatMetric(latestWindow?.avg_optical_flow_mean)}
        </Text>
        <Text style={styles.row}>
          windowEngagement: {latestWindow?.engagement_score ?? 0}
        </Text>
        <Text style={styles.row}>
          buffer: windows={bufferStatus.pendingWindows} summaries=
          {bufferStatus.pendingSummaries}
        </Text>
        {mediaPipeResult.error ? (
          <Text style={[styles.row, styles.errorText]}>
            mediaPipeError: {mediaPipeResult.error}
          </Text>
        ) : null}
        {cameraError != null ? (
          <Text style={[styles.row, styles.errorText]}>error: {cameraError}</Text>
        ) : null}
      </View>
    </View>
  );
}

const formatMetric = (
  value: number | null | undefined,
  digits = 3,
): string => (value == null ? 'n/a' : value.toFixed(digits));

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    borderColor: 'rgba(148, 163, 184, 0.24)',
    borderRadius: 18,
    borderWidth: 1,
    gap: 4,
    padding: 16,
  },
  errorText: {
    color: '#fda4af',
  },
  heading: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 10,
  },
  hintText: {
    color: '#93c5fd',
    marginTop: 2,
  },
  row: {
    color: '#dbe4ff',
    fontSize: 13,
    lineHeight: 18,
  },
  section: {
    color: '#5eead4',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
    marginTop: 8,
  },
  stateText: {
    color: '#fef3c7',
    fontWeight: '700',
  },
  wrapper: {
    left: 0,
    paddingHorizontal: 16,
    position: 'absolute',
    right: 0,
    top: 0,
  },
});
