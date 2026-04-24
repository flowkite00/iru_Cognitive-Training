import { Image } from 'expo-image';
import { router } from 'expo-router';
import {
  ImageBackground,
  ImageStyle,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import backgroundImage from '@/assets/images/background.png';
import learningCenterImage from '@/assets/images/learning-center.png';
import type { TrainingAreaId, TrainingAreaRoute } from '@/src/entities/training-game';

type MainArea = {
  id: TrainingAreaId;
  accessibilityLabel: string;
  label: string;
  route: TrainingAreaRoute;
  style: StyleProp<ViewStyle>;
  buildingStyle: StyleProp<ImageStyle>;
};

export function MainPage() {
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
                contentFit="contain"
                source={learningCenterImage}
                style={[styles.building, area.buildingStyle]}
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
    height: '74%',
    width: '66%',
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
    height: '18%',
    left: '35%',
    top: '35%',
    width: '20%',
  },
  topLeftBuilding: {
    transform: [{ rotate: '-2deg' }],
  },
  topRightArea: {
    height: '17%',
    right: '18%',
    top: '44%',
    width: '19%',
  },
  topRightBuilding: {
    transform: [{ rotate: '2deg' }],
  },
  bottomLeftArea: {
    height: '18%',
    left: '17%',
    top: '70%',
    width: '20%',
  },
  bottomLeftBuilding: {
    transform: [{ rotate: '-3deg' }],
  },
  bottomRightArea: {
    height: '19%',
    right: '16%',
    top: '72%',
    width: '20%',
  },
  bottomRightBuilding: {
    transform: [{ rotate: '3deg' }],
  },
});

const MAIN_AREAS: MainArea[] = [
  {
    id: 'attention',
    accessibilityLabel: 'attention training area',
    label: '주의력',
    route: '/games/attention/index',
    style: styles.topLeftArea,
    buildingStyle: styles.topLeftBuilding,
  },
  {
    id: 'memory',
    accessibilityLabel: 'memory training area',
    label: '기억력',
    route: '/games/memory/index',
    style: styles.topRightArea,
    buildingStyle: styles.topRightBuilding,
  },
  {
    id: 'language',
    accessibilityLabel: 'language training area',
    label: '언어',
    route: '/games/language/index',
    style: styles.bottomLeftArea,
    buildingStyle: styles.bottomLeftBuilding,
  },
  {
    id: 'problem-solving',
    accessibilityLabel: 'problem solving training area',
    label: '문제해결',
    route: '/games/problem-solving/index',
    style: styles.bottomRightArea,
    buildingStyle: styles.bottomRightBuilding,
  },
];
