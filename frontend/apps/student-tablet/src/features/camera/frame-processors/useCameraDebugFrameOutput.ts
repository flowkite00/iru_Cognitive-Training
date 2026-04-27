import { Worklets } from 'react-native-worklets-core';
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

          Worklets.runOnJS(() =>
            onStats({
            lastProcessedAt: now,
            pixelFormat: frame.pixelFormat,
            resolution: `${frame.width}x${frame.height}`,
            }),
          );
      });
      } catch (_error) {
        Worklets.runOnJS(onDrop);
      }
    },
    [enabled, onDrop, onStats],
  );
}
