import { Image } from 'expo-image';
import { router } from 'expo-router';
import {
  ImageBackground,
  ImageStyle,
  Pressable,
  StyleProp,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import backgroundImage from '@/assets/images/background.png';
import learningCenterImage from '@/assets/images/learning-center.png';
import type { TrainingAreaId, TrainingAreaRoute } from '@/src/entities/training-game';

import { styles } from './MainPage.styles';

type MainArea = {
  id: TrainingAreaId;
  accessibilityLabel: string;
  label: string;
  route: TrainingAreaRoute;
  style: StyleProp<ViewStyle>;
  buildingStyle: StyleProp<ImageStyle>;
};

const LOGIN_ROUTE = '/' as const;

export function MainPage() {
  const handleAreaPress = (route: TrainingAreaRoute) => {
    router.push({ pathname: route });
  };

  const handleLoginDebugPress = () => {
    router.replace(LOGIN_ROUTE);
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

          <Pressable
            accessibilityLabel="login debug"
            accessibilityRole="button"
            onPress={handleLoginDebugPress}
            style={({ pressed }) => [
              styles.loginDebugButton,
              pressed && styles.loginDebugButtonPressed,
            ]}
          >
            <Text style={styles.loginDebugButtonText}>로그인</Text>
          </Pressable>
        </ImageBackground>
      </View>
    </View>
  );
}

const MAIN_AREAS: MainArea[] = [
  {
    id: 'attention',
    accessibilityLabel: 'attention training area',
    label: '주의력',
    route: '/areas/attention',
    style: styles.topLeftArea,
    buildingStyle: styles.topLeftBuilding,
  },
  {
    id: 'memory',
    accessibilityLabel: 'memory training area',
    label: '기억력',
    route: '/areas/memory',
    style: styles.topRightArea,
    buildingStyle: styles.topRightBuilding,
  },
  {
    id: 'language',
    accessibilityLabel: 'language training area',
    label: '언어',
    route: '/areas/language',
    style: styles.bottomLeftArea,
    buildingStyle: styles.bottomLeftBuilding,
  },
  {
    id: 'problem-solving',
    accessibilityLabel: 'problem solving training area',
    label: '문제해결',
    route: '/areas/problem-solving',
    style: styles.bottomRightArea,
    buildingStyle: styles.bottomRightBuilding,
  },
];
