import {
  ImageBackground,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from 'react-native';

type HiddenMountedImagesProps = {
  resizeMode?: 'cover' | 'contain';
  sources: readonly ImageSourcePropType[];
};

export function HiddenMountedImages({
  resizeMode = 'cover',
  sources,
}: HiddenMountedImagesProps) {
  const visibleSources = sources.filter(Boolean);

  if (visibleSources.length === 0) {
    return null;
  }

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={styles.container}
    >
      {visibleSources.map((source, index) => (
        <ImageBackground
          imageStyle={styles.image}
          key={getImageSourceKey(source, index)}
          resizeMode={resizeMode}
          source={source}
          style={styles.image}
        />
      ))}
    </View>
  );
}

function getImageSourceKey(source: ImageSourcePropType, index: number) {
  if (typeof source === 'number') {
    return `module-${source}`;
  }

  if (typeof source === 'string') {
    return `uri-${source}`;
  }

  if (Array.isArray(source)) {
    return `array-${index}-${source.map((item) => item.uri ?? 'empty').join('|')}`;
  }

  return source.uri ? `uri-${source.uri}` : `source-${index}`;
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0,
  },
  image: {
    ...StyleSheet.absoluteFillObject,
  },
});
