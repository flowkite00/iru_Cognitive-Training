import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import 'react-native-reanimated';

import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import { preloadAppImageAssets } from '@/src/shared/assets';
import { MainBgmController } from '@/src/shared/audio';
import { AssetLoadingOverlay, ImageMountGate } from '@/src/shared/ui';
import { preloadMainPageAssets } from '@/src/widgets/mainpage';

const ROOT_STACK_SCREEN_OPTIONS = {
  animation: 'none',
  gestureEnabled: false,
  headerShown: false,
  navigationBarHidden: true,
  statusBarHidden: true,
  contentStyle: {
    backgroundColor: 'transparent',
  },
} as const;

export default function RootLayout() {
  const [areAssetsReady, setAreAssetsReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    Promise.all([preloadMainPageAssets(), preloadAppImageAssets()]).finally(() => {
      if (isMounted) {
        setAreAssetsReady(true);
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);

    return () => subscription.remove();
  }, []);

  return (
    <View style={styles.root}>
      {areAssetsReady ? (
        <ImageMountGate source={introIvoryPaperTextureImage} style={styles.content}>
          <Image
            cachePolicy="memory-disk"
            contentFit="cover"
            pointerEvents="none"
            source={introIvoryPaperTextureImage}
            style={styles.background}
            transition={0}
          />
          <MainBgmController />
          <Stack screenOptions={ROOT_STACK_SCREEN_OPTIONS} />
        </ImageMountGate>
      ) : (
        <AssetLoadingOverlay />
      )}
      <StatusBar hidden />
    </View>
  );
}

const styles = StyleSheet.create({
  background: {
    ...StyleSheet.absoluteFillObject,
  },
  content: {
    flex: 1,
  },
  root: {
    backgroundColor: '#fff6e6',
    flex: 1,
  },
});
