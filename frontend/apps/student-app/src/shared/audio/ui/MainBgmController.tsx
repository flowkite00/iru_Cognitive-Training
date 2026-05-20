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
    let isMounted = true;

    void setAudioModeAsync({
      interruptionMode: 'mixWithOthers',
      playsInSilentMode: true,
    })
      .catch((error: unknown) => {
        console.warn('[student-app bgm] failed to prepare audio mode on app start', error);
      })
      .finally(() => {
        if (isMounted) {
          startMainBgmRuntime();
        }
      });

    const appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        void setAudioModeAsync({
          interruptionMode: 'mixWithOthers',
          playsInSilentMode: true,
        })
          .catch((error: unknown) => {
            console.warn('[student-app bgm] failed to prepare audio mode on app resume', error);
          })
          .finally(() => {
            setMainBgmAppActive(true);
          });
        return;
      }

      setMainBgmAppActive(false);
    });

    return () => {
      isMounted = false;
      appStateSubscription.remove();
      releaseMainBgmRuntime();
    };
  }, []);

  return null;
}
