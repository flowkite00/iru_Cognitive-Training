import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Camera,
  type CameraDevice,
  type ReadonlyFrameProcessor,
} from 'react-native-vision-camera';

type CameraPreviewProps = {
  device: CameraDevice;
  frameProcessor: ReadonlyFrameProcessor;
  isActive: boolean;
  onError: (error: Error) => void;
  onPreviewStarted: () => void;
};

export function CameraPreview({
  device,
  frameProcessor,
  isActive,
  onError,
  onPreviewStarted,
}: CameraPreviewProps): React.JSX.Element {
  return (
    <View style={styles.container}>
      <Camera
        device={device}
        isActive={isActive}
        frameProcessor={frameProcessor}
        onError={onError}
        onPreviewStarted={onPreviewStarted}
        pixelFormat="yuv"
        resizeMode="cover"
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#020617',
    flex: 1,
  },
});
