import { StyleSheet } from 'react-native';

import { sharedInferenceSpeakingStyles } from './InferenceSpeakingShared.styles';

export const styles = StyleSheet.create({
  ...sharedInferenceSpeakingStyles,
  contentColumn: {
    maxWidth: 920,
    width: '92%',
  },
  description: {
    color: '#4d4d4d',
    fontSize: 21,
    fontWeight: '600',
    lineHeight: 31,
    marginBottom: 26,
    maxWidth: 640,
    textAlign: 'center',
  },
  passage: {
    color: '#242424',
    fontSize: 23,
    fontWeight: '700',
    lineHeight: 33,
    marginBottom: 16,
    textAlign: 'center',
  },
  title: {
    ...sharedInferenceSpeakingStyles.title,
    marginBottom: 14,
  },
});
