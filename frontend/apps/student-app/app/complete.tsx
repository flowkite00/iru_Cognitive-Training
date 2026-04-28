import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import learningCenterImage from '@/assets/images/learning-center.png';
import { clearSessionFlow } from '@/src/features/session-flow/model/store';

export default function CompleteScreen() {
  const handleRestartPress = () => {
    clearSessionFlow();
    router.replace('/');
  };

  return (
    <View style={styles.screen}>
      <View style={styles.stage}>
        <Image contentFit="contain" source={learningCenterImage} style={styles.image} />

        <Text style={styles.title}>참 잘했어요!</Text>
        <Text style={styles.description}>오늘의 네 가지 게임을 모두 마쳤어요.</Text>

        <Pressable
          accessibilityLabel="처음으로"
          accessibilityRole="button"
          onPress={handleRestartPress}
          style={({ pressed }) => [styles.restartButton, pressed && styles.buttonPressed]}
        >
          <Text style={styles.restartButtonText}>처음으로</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: 'center',
    backgroundColor: '#f4e9c9',
    flex: 1,
    justifyContent: 'center',
  },
  stage: {
    alignItems: 'center',
    aspectRatio: 16 / 9,
    backgroundColor: '#fffaf0',
    borderColor: '#2b2b2b',
    borderRadius: 36,
    borderWidth: 3,
    justifyContent: 'center',
    maxHeight: '100%',
    maxWidth: 1180,
    overflow: 'hidden',
    paddingHorizontal: 40,
    position: 'relative',
    width: '100%',
  },
  image: {
    height: 180,
    marginBottom: 12,
    width: 220,
  },
  title: {
    color: '#242424',
    fontSize: 44,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 54,
    marginBottom: 10,
    textAlign: 'center',
  },
  description: {
    color: '#4d4d4d',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 30,
    marginBottom: 28,
    textAlign: 'center',
  },
  restartButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 16,
    justifyContent: 'center',
    minWidth: 180,
    paddingHorizontal: 30,
    paddingVertical: 16,
  },
  restartButtonText: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 26,
    textAlign: 'center',
  },
  buttonPressed: {
    opacity: 0.84,
    transform: [{ scale: 0.98 }],
  },
});
