import { useCameraPermission } from 'react-native-vision-camera';

export function useCameraAccess() {
  return useCameraPermission();
}
