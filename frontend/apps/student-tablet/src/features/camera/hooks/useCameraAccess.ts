import { useCallback, useMemo, useState } from 'react';
import { useCameraPermission } from 'react-native-vision-camera';

export function useCameraAccess() {
  const [hasRequestedPermission, setHasRequestedPermission] = useState(false);
  const { hasPermission, requestPermission } = useCameraPermission();

  const requestCameraPermission = useCallback(async () => {
    setHasRequestedPermission(true);
    return requestPermission();
  }, [requestPermission]);

  return useMemo(
    () => ({
      canRequestPermission: !hasPermission,
      hasPermission,
      requestPermission: requestCameraPermission,
      status: hasPermission
        ? 'granted'
        : hasRequestedPermission
          ? 'denied'
          : 'not-determined',
    }),
    [hasPermission, hasRequestedPermission, requestCameraPermission],
  );
}
