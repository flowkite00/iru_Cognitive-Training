import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { styles } from './FaceRecognitionScreen.styles';
import {
  createDevelopmentFaceRecognitionDetector,
  useFaceRecognitionGate,
} from '../model/useFaceRecognitionGate';

const NEXT_ROUTE = '/main' as Href;

export function FaceRecognitionScreen() {
  const detector = useMemo(
    () => createDevelopmentFaceRecognitionDetector(),
    [],
  );

  const { completeFaceRecognition, status } = useFaceRecognitionGate({
    detector,
    onCompleted: () => {
      router.replace(NEXT_ROUTE);
    },
  });

  const isRecognized = status === 'recognized';

  return (
    <View style={styles.screen}>
      <View style={styles.stage}>
        <View style={styles.cameraPreview} />

        <View style={styles.overlay}>
          <View style={[styles.promptBox, isRecognized && styles.promptBoxComplete]}>
            <Text style={styles.promptText}>
              {isRecognized ? '얼굴 인식이 완료됐어요!' : '얼굴을 화면에 맞춰주세요!'}
            </Text>
          </View>

          {isRecognized ? (
            <View style={styles.completeBadge}>
              <Text style={styles.completeBadgeText}>완료</Text>
            </View>
          ) : (
            <Pressable
              accessibilityLabel="디버그 얼굴 인식 완료"
              accessibilityRole="button"
              onPress={completeFaceRecognition}
              style={({ pressed }) => [
                styles.debugButton,
                pressed && styles.debugButtonPressed,
              ]}
            >
              <Text style={styles.debugButtonText}>디버그 완료</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}
