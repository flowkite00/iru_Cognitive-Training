import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import loadActiveImage from '@/assets/images/loading/load_1.png';
import loadInactiveImage from '@/assets/images/loading/load_2.png';

type AssetLoadingOverlayProps = {
  message?: string;
};

export function AssetLoadingOverlay(_props: AssetLoadingOverlayProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % 3);
    }, 900);
    return () => clearInterval(timer);
  }, []);

  return (
    <View style={styles.overlay}>
      <Image
        cachePolicy="memory-disk"
        contentFit="cover"
        pointerEvents="none"
        source={introIvoryPaperTextureImage}
        style={styles.background}
        transition={0}
      />
      <View style={styles.elephantRow}>
        {([0, 1, 2] as const).map((index) => (
          <Image
            key={index}
            contentFit="contain"
            pointerEvents="none"
            source={index === activeIndex ? loadActiveImage : loadInactiveImage}
            style={[
              styles.elephant,
              index === activeIndex && styles.elephantActive,
            ]}
            transition={0}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  background: {
    ...StyleSheet.absoluteFillObject,
  },
  elephant: {
    height: 160,
    opacity: 0.4,
    width: 160,
  },
  elephantActive: {
    height: 200,
    opacity: 1,
    width: 200,
  },
  elephantRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 32,
    justifyContent: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    backgroundColor: '#fff6e6',
    justifyContent: 'center',
    zIndex: 100,
  },
});
