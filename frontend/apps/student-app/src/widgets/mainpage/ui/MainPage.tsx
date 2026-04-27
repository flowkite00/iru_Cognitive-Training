import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect } from 'react';
import {
  Image as NativeImage,
  ImageBackground,
  ImageSourcePropType,
  ImageStyle,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import backgroundImage from '@/assets/images/background.png';
import focusSectionImage from '@/assets/images/mainpage/focus-section.png';
import languageSectionImage from '@/assets/images/mainpage/language-section.png';
import memorySectionImage from '@/assets/images/mainpage/memory-section.png';
import problemSolvingSectionImage from '@/assets/images/mainpage/problem-solving-section.png';
import type { TrainingAreaId, TrainingAreaRoute } from '@/src/entities/training-game';

type MainArea = {
  id: TrainingAreaId;
  accessibilityLabel: string;
  image: ImageSourcePropType;
  label: string;
  route: TrainingAreaRoute;
  style: StyleProp<ViewStyle>;
  buildingStyle: StyleProp<ImageStyle>;
};

export function MainPage() {
  useEffect(() => {
    const imageUris = MAIN_AREAS.map((area) => NativeImage.resolveAssetSource(area.image)?.uri).filter(
      (uri): uri is string => Boolean(uri),
    );

    Image.prefetch(imageUris, 'memory-disk');
  }, []);

  const handleAreaPress = (route: TrainingAreaRoute) => {
    router.push({ pathname: route });
  };

  return (
    <View style={styles.screen}>
      <View style={styles.stage}>
        <ImageBackground source={backgroundImage} resizeMode="stretch" style={styles.map}>
          {MAIN_AREAS.map((area) => (
            <Pressable
              accessibilityLabel={area.accessibilityLabel}
              accessibilityRole="button"
              key={area.id}
              onPress={() => handleAreaPress(area.route)}
              style={({ pressed }) => [styles.area, area.style, pressed && styles.areaPressed]}
            >
              <Image
                cachePolicy="memory-disk"
                contentFit="contain"
                priority="high"
                source={area.image}
                style={[styles.building, area.buildingStyle]}
                transition={0}
              />
              <Text style={styles.areaLabel}>{area.label}</Text>
            </Pressable>
          ))}
        </ImageBackground>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: 'center',
    backgroundColor: '#efe6d1',
    flex: 1,
    justifyContent: 'center',
  },
  stage: {
    aspectRatio: 16 / 10,
    maxHeight: '100%',
    maxWidth: '100%',
    overflow: 'hidden',
    width: '100%',
  },
  map: {
    flex: 1,
    position: 'relative',
  },
  area: {
    alignItems: 'center',
    justifyContent: 'flex-start',
    position: 'absolute',
  },
  areaPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  building: {
    height: '94%',
    width: '108%',
  },
  areaLabel: {
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    borderColor: '#5e8f35',
    borderRadius: 12,
    borderWidth: 1,
    color: '#244315',
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 22,
    marginTop: -6,
    minWidth: 72,
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 3,
    textAlign: 'center',
  },
  topLeftArea: {
    height: '29%',
    left: '30%',
    top: '26%',
    width: '30%',
  },
  topLeftBuilding: {
    transform: [{ rotate: '-2deg' }],
  },
  topRightArea: {
    height: '28%',
    right: '12%',
    top: '35%',
    width: '29%',
  },
  topRightBuilding: {
    transform: [{ rotate: '2deg' }],
  },
  bottomLeftArea: {
    height: '29%',
    left: '10%',
    top: '60%',
    width: '30%',
  },
  bottomLeftBuilding: {
    transform: [{ rotate: '-3deg' }],
  },
  bottomRightArea: {
    height: '30%',
    right: '9%',
    top: '62%',
    width: '31%',
  },
  bottomRightBuilding: {
    transform: [{ rotate: '3deg' }],
  },
});

const MAIN_AREAS: MainArea[] = [
  {
    id: 'attention',
    accessibilityLabel: 'attention training area',
    image: focusSectionImage,
    label: '주의력',
    route: '/areas/attention',
    style: styles.topLeftArea,
    buildingStyle: styles.topLeftBuilding,
  },
  {
    id: 'memory',
    accessibilityLabel: 'memory training area',
    image: memorySectionImage,
    label: '기억력',
    route: '/areas/memory',
    style: styles.topRightArea,
    buildingStyle: styles.topRightBuilding,
  },
  {
    id: 'language',
    accessibilityLabel: 'language training area',
    image: languageSectionImage,
    label: '언어',
    route: '/areas/language',
    style: styles.bottomLeftArea,
    buildingStyle: styles.bottomLeftBuilding,
  },
  {
    id: 'problem-solving',
    accessibilityLabel: 'problem solving training area',
    image: problemSolvingSectionImage,
    label: '문제해결',
    route: '/areas/problem-solving',
    style: styles.bottomRightArea,
    buildingStyle: styles.bottomRightBuilding,
  },
];
