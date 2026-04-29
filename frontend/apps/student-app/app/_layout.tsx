import { Stack } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { BackHandler } from 'react-native';
import 'react-native-reanimated';

import { MainBgmController } from '@/src/shared/audio';
import { preloadMainPageAssets } from '@/src/widgets/mainpage';

const ROOT_STACK_SCREEN_OPTIONS = {
  gestureEnabled: false,
  headerShown: false,
  navigationBarHidden: true,
  statusBarHidden: true,
} as const;

export default function RootLayout() {
  useEffect(() => {
    void preloadMainPageAssets();
  }, []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {
      // Some web and simulator environments do not support runtime orientation locks.
    });
  }, []);

  return (
    <>
      <MainBgmController />
      <Stack screenOptions={ROOT_STACK_SCREEN_OPTIONS} />
      <StatusBar hidden />
    </>
  );
}
