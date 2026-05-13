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
          key={`${index}-${String(source)}`}
          resizeMode={resizeMode}
          source={source}
          style={styles.image}
        />
      ))}
    </View>
  );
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
