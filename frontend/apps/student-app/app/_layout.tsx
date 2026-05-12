import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { BackHandler } from 'react-native';
import 'react-native-reanimated';

import { preloadAppImageAssets } from '@/src/shared/assets';
import { MainBgmController } from '@/src/shared/audio';
import { preloadMainPageAssets } from '@/src/widgets/mainpage';

const ROOT_STACK_SCREEN_OPTIONS = {
  animation: 'none',
  gestureEnabled: false,
  headerShown: false,
  navigationBarHidden: true,
  statusBarHidden: true,
} as const;

export default function RootLayout() {
  useEffect(() => {
    void preloadMainPageAssets();
    void preloadAppImageAssets();
  }, []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);

    return () => subscription.remove();
  }, []);

  return (
    <>
      <MainBgmController />
      <Stack screenOptions={ROOT_STACK_SCREEN_OPTIONS} />
      <StatusBar hidden />
    </>
  );
}
