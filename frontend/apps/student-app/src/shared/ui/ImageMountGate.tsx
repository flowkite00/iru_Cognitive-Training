import { Image, type ImageSource } from 'expo-image';
import { PropsWithChildren, useCallback, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { AssetLoadingOverlay } from './AssetLoadingOverlay';

type ImageMountGateProps = PropsWithChildren<ViewProps & {
  loadingMessage?: string;
  source?: ImageSource | number | string | ImageSource[];
  sources?: readonly (ImageSource | number | string | ImageSource[])[];
  style?: StyleProp<ViewStyle>;
}>;

export function ImageMountGate({
  children,
  loadingMessage,
  source,
  sources,
  style,
  ...viewProps
}: ImageMountGateProps) {
  const imageSources = sources ?? (source == null ? [] : [source]);
  const [loadedImageKeys, setLoadedImageKeys] = useState<ReadonlySet<string>>(() => new Set());
  const isImageReady = imageSources.length === 0 || imageSources.every((imageSource, index) =>
    loadedImageKeys.has(getImageSourceKey(imageSource, index)),
  );
  const handleImageReady = useCallback((imageKey: string) => {
    setLoadedImageKeys((currentImageKeys) => {
      if (currentImageKeys.has(imageKey)) {
        return currentImageKeys;
      }

      const nextImageKeys = new Set(currentImageKeys);
      nextImageKeys.add(imageKey);
      return nextImageKeys;
    });
  }, []);

  return (
    <View {...viewProps} style={[styles.container, style]}>
      {imageSources.map((imageSource, index) => {
        const imageKey = getImageSourceKey(imageSource, index);

        return (
          <Image
            cachePolicy="memory-disk"
            contentFit="cover"
            key={`${imageKey}-${index}`}
            onError={() => handleImageReady(imageKey)}
            onLoad={() => handleImageReady(imageKey)}
            priority="high"
            source={imageSource}
            style={styles.hiddenImage}
            transition={0}
          />
        );
      })}
      <View style={[styles.content, !isImageReady && styles.hiddenContent]}>
        {children}
      </View>
      {!isImageReady ? <AssetLoadingOverlay message={loadingMessage} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
  content: {
    flex: 1,
  },
  hiddenContent: {
    opacity: 0,
  },
  hiddenImage: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0,
  },
});

function getImageSourceKey(
  source: ImageSource | number | string | ImageSource[],
  index: number,
) {
  if (typeof source === 'number') {
    return `module-${source}`;
  }

  if (typeof source === 'string') {
    return `uri-${source}`;
  }

  if (Array.isArray(source)) {
    return `array-${index}-${source
      .map((item) => ('uri' in item ? item.uri ?? 'empty' : 'empty'))
      .join('|')}`;
  }

  return 'uri' in source && source.uri ? `uri-${source.uri}` : `source-${index}`;
}
