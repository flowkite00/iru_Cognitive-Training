import { setAudioModeAsync } from 'expo-audio';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import {
  releaseMainBgmRuntime,
  setMainBgmAppActive,
  startMainBgmRuntime,
} from '../model/mainBgmRuntime';

export function MainBgmController() {
  useEffect(() => {
    void setAudioModeAsync({
      interruptionMode: 'mixWithOthers',
      playsInSilentMode: true,
    });
    startMainBgmRuntime();

    const appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        void setAudioModeAsync({
          interruptionMode: 'mixWithOthers',
          playsInSilentMode: true,
        });
        setMainBgmAppActive(true);
        return;
      }

      setMainBgmAppActive(false);
    });

    return () => {
      appStateSubscription.remove();
      releaseMainBgmRuntime();
    };
  }, []);

  return null;
}
