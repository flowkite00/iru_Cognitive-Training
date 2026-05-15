import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

type MediaPipeCameraPreviewProps = {
  isRecognized: boolean;
  onPreviewReady?: () => void;
  onRecognized: (result: { confidence: number; source: 'mediapipe' }) => void;
};

export function MediaPipeCameraPreview({
  isRecognized: _isRecognized,
  onPreviewReady,
  onRecognized: _onRecognized,
}: MediaPipeCameraPreviewProps) {
  useEffect(() => {
    onPreviewReady?.();
  }, [onPreviewReady]);

  return (
    <View style={styles.container}>
      <Text style={styles.text}>Camera preview is available on Android tablet builds.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    backgroundColor: '#020617',
    justifyContent: 'center',
  },
  text: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0,
    textAlign: 'center',
  },
});
