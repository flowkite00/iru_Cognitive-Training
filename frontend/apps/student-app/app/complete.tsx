import { useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import learningCenterImage from '@/assets/images/learning-center.png';
import { uploadAttentionSession } from '@/src/features/session-flow/model/attentionUploadClient';
import {
  clearSessionFlow,
  getAttentionUploadPayload,
} from '@/src/features/session-flow/model/store';

export default function CompleteScreen() {
  const uploadStartedRef = useRef(false);
  const [attentionUploadStatus, setAttentionUploadStatus] = useState('attention local-ready');

  useEffect(() => {
    if (uploadStartedRef.current) {
      return;
    }

    uploadStartedRef.current = true;
    const payload = getAttentionUploadPayload();

    if (payload == null) {
      setAttentionUploadStatus('attention empty');
      return;
    }

    uploadAttentionSession(payload)
      .then((result) => {
        setAttentionUploadStatus(result.message);
        console.warn('student-app attention upload result', result);
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        setAttentionUploadStatus(`attention upload error: ${message}`);
        console.warn('student-app attention upload error', message);
      });
  }, []);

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

        <Text style={styles.uploadStatus}>{attentionUploadStatus}</Text>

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
  uploadStatus: {
    color: '#6b7280',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 16,
    marginBottom: 12,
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
