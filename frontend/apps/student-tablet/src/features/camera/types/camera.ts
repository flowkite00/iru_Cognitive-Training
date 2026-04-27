import type { PixelFormat } from 'react-native-vision-camera';

export type CameraRuntimeStatus =
  | 'permission-denied'
  | 'no-device'
  | 'ready';

export type CameraDebugStats = {
  droppedFrames: number;
  frameCount: number;
  lastProcessedAt: number | null;
  pixelFormat: PixelFormat | string;
  resolution: string;
};

export type CameraDebugSnapshot = {
  lastProcessedAt: number;
  pixelFormat: CameraDebugStats['pixelFormat'];
  resolution: string;
};

export type CameraPermissionSnapshot = {
  canRequestPermission: boolean;
  hasPermission: boolean;
  status: 'granted' | 'denied' | 'not-determined';
};
