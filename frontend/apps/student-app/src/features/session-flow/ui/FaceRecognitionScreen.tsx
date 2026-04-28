import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { Text, View } from 'react-native';

import { styles } from './FaceRecognitionScreen.styles';
import { MediaPipeCameraPreview } from './MediaPipeCameraPreview';
import { useFaceRecognitionGate } from '../model/useFaceRecognitionGate';

const NEXT_ROUTE = '/main' as Href;

export function FaceRecognitionScreen() {
  const { recognizeFace, status } = useFaceRecognitionGate({
    onCompleted: () => {
      router.replace(NEXT_ROUTE);
    },
  });

  const isRecognized = status === 'recognized';

  return (
    <View style={styles.screen}>
      <View style={styles.stage}>
        <View style={styles.cameraPreview}>
          <MediaPipeCameraPreview
            isRecognized={isRecognized}
            onRecognized={recognizeFace}
          />
        </View>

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
          ) : null}
        </View>
      </View>
    </View>
  );
}
