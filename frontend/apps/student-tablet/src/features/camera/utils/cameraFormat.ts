import type { CameraDevice } from 'react-native-vision-camera';

export function getPreferredCameraName(device: CameraDevice): string {
  return device.name || `${device.position} camera`;
}
