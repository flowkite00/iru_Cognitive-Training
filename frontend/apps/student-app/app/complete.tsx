import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import forestImage from '@/assets/images/forest.png';
import starElephantImage from '@/assets/images/star-elephant.png';
import { clearSessionFlow } from '@/src/features/session-flow/model/store';

const COMPLETE_TEXT = {
  backToStart: '\uCC98\uC74C\uC73C\uB85C',
  description: '\uC624\uB298\uC758 \uB124 \uAC00\uC9C0 \uAC8C\uC784\uC744 \uBAA8\uB450 \uB9C8\uCCE4\uC5B4\uC694.',
  title: '\uC815\uB9D0 \uBA4B\uC838\uC694!',
} as const;

export default function CompleteScreen() {
  const handleRestartPress = () => {
    clearSessionFlow();
    router.replace('/');
  };

  return (
    <View style={styles.screen}>
      <View style={styles.stage}>
        <View style={styles.copyGroup}>
          <Text style={styles.title}>{COMPLETE_TEXT.title}</Text>
          <Text style={styles.description}>{COMPLETE_TEXT.description}</Text>
        </View>

        <View style={styles.scene}>
          <Image contentFit="contain" source={forestImage} style={styles.forestImage} />
          <Image contentFit="contain" source={starElephantImage} style={styles.elephantImage} />
        </View>

        <View style={styles.actionGroup}>
          <Pressable
            accessibilityLabel={COMPLETE_TEXT.backToStart}
            accessibilityRole="button"
            onPress={handleRestartPress}
            style={({ pressed }) => [styles.restartButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.restartButtonText}>{COMPLETE_TEXT.backToStart}</Text>
          </Pressable>
        </View>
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
    paddingHorizontal: 56,
    position: 'relative',
    width: '100%',
  },
  copyGroup: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    top: 56,
    zIndex: 2,
  },
  scene: {
    alignItems: 'center',
    bottom: -90,
    height: 716,
    justifyContent: 'flex-end',
    maxWidth: 1560,
    position: 'absolute',
    width: '134%',
  },
  forestImage: {
    bottom: 0,
    height: 716,
    position: 'absolute',
    width: '100%',
  },
  elephantImage: {
    bottom: 228,
    height: 365,
    position: 'absolute',
    width: 410,
  },
  actionGroup: {
    alignItems: 'center',
    bottom: 52,
    position: 'absolute',
    zIndex: 3,
  },
  title: {
    color: '#242424',
    fontSize: 54,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 64,
    marginBottom: 8,
    textAlign: 'center',
  },
  description: {
    color: '#4d4d4d',
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 38,
    textAlign: 'center',
  },
  restartButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 18,
    height: 68,
    justifyContent: 'center',
    minWidth: 210,
    paddingHorizontal: 34,
  },
  restartButtonText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 30,
    textAlign: 'center',
  },
  buttonPressed: {
    opacity: 0.84,
    transform: [{ scale: 0.98 }],
  },
});
