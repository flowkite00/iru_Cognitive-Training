/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

jest.mock('react-native-vision-camera', () => {
  const { View } = require('react-native');

  return {
    Camera: View,
    useAsyncRunner: () => ({
      runAsync: (worklet: () => void) => {
        worklet();
        return true;
      },
    }),
    useCameraDevice: () => ({
      id: 'front-camera',
      name: 'Mock Front Camera',
      position: 'front',
    }),
    useCameraPermission: () => ({
      status: 'authorized',
      hasPermission: true,
      canRequestPermission: false,
      requestPermission: jest.fn().mockResolvedValue(true),
    }),
    useFrameOutput: () => ({ type: 'frame-output' }),
  };
});

jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (callback: (...args: unknown[]) => void, ...args: unknown[]) =>
    callback(...args),
}));

test('renders correctly', async () => {
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<App />);
  });
});
