import { Worklets } from 'react-native-worklets-core';
import { useAsyncRunner, useFrameOutput } from 'react-native-vision-camera';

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
  const asyncRunner = useAsyncRunner();

  return useFrameOutput({
    dropFramesWhileBusy: true,
    pixelFormat: 'yuv',
    onFrame(frame) {
      'worklet';

      if (!enabled) {
        frame.dispose();
        return;
      }

      const now = Date.now();

      const wasHandled = asyncRunner.runAsync(() => {
        'worklet';

        try {
          Worklets.runOnJS(() => onStats({
            lastProcessedAt: now,
            pixelFormat: frame.pixelFormat,
            resolution: `${frame.width}x${frame.height}`,
          }));
        } finally {
          frame.dispose();
        }
      });

      if (!wasHandled) {
        Worklets.runOnJS(onDrop);
        frame.dispose();
      }
    },
    onFrameDropped() {
      'worklet';
      Worklets.runOnJS(onDrop);
    },
  });
}
