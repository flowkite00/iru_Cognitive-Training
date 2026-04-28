import { useRunOnJS } from 'react-native-worklets-core';
import {
  runAsync,
  type Frame,
  useFrameProcessor,
} from 'react-native-vision-camera';

import type { CameraDebugSnapshot } from '../types/camera';

type CameraDebugFrameOutputParams = {
  enabled: boolean;
  onDrop: () => void;
  onStats: (stats: CameraDebugSnapshot) => void;
};

export function useCameraDebugFrameOutput({
  enabled,
  onDrop,
  onStats,
}: CameraDebugFrameOutputParams) {
  const emitStats = useRunOnJS((stats: CameraDebugSnapshot) => {
    onStats(stats);
  }, [onStats]);

  const emitDrop = useRunOnJS(() => {
    onDrop();
  }, [onDrop]);

  return useFrameProcessor(
    (frame: Frame) => {
      'worklet';

      if (!enabled) {
        return;
      }

      const now = Date.now();

      try {
        runAsync(frame, () => {
        'worklet';

          emitStats({
            lastProcessedAt: now,
            pixelFormat: frame.pixelFormat,
            resolution: `${frame.width}x${frame.height}`,
          });
      });
      } catch (_error) {
        emitDrop();
      }
    },
    [emitDrop, emitStats, enabled],
  );
}
