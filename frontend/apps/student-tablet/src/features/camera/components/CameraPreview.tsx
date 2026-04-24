import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Camera,
  type CameraDevice,
  type CameraFrameOutput,
} from 'react-native-vision-camera';

type CameraPreviewProps = {
  device: CameraDevice;
  frameOutput: CameraFrameOutput;
  isActive: boolean;
  onError: (error: Error) => void;
  onPreviewStarted: () => void;
};

export function CameraPreview({
  device,
  frameOutput,
  isActive,
  onError,
  onPreviewStarted,
}: CameraPreviewProps): React.JSX.Element {
  return (
    <View style={styles.container}>
      <Camera
        device={device}
        isActive={isActive}
        onError={onError}
        onPreviewStarted={onPreviewStarted}
        outputs={[frameOutput]}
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
