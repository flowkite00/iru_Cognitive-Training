import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  stage: {
    position: 'relative',
  },
  mapLayer: {
    position: 'absolute',
    zIndex: 4,
  },
  leftRoll: {
    position: 'absolute',
    zIndex: 2,
  },
  rightRoll: {
    position: 'absolute',
    zIndex: 2,
  },
  stamp: {
    position: 'absolute',
    zIndex: 3,
  },
});
