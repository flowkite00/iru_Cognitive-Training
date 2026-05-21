import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

type SharedInferenceSpeakingStyles = {
  backgroundImage: ImageStyle;
  backgroundLayer: ViewStyle;
  centerContent: ViewStyle;
  container: ViewStyle;
  introButtonRow: ViewStyle;
  optionButton: ViewStyle;
  optionButtonDisabled: ViewStyle;
  optionGrid: ViewStyle;
  optionText: TextStyle;
  pressed: ViewStyle;
  primaryButton: ViewStyle;
  primaryButtonDisabled: ViewStyle;
  primaryButtonText: TextStyle;
  promptCard: ViewStyle;
  question: TextStyle;
  questionContent: ViewStyle;
  secondaryButton: ViewStyle;
  secondaryButtonText: TextStyle;
  title: TextStyle;
};

export const sharedInferenceSpeakingStyles = {
  backgroundImage: {
    height: '100%',
    opacity: 0.75,
    width: '100%',
  },
  backgroundLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  centerContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 36,
  },
  container: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  introButtonRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 100,
    justifyContent: 'center',
  },
  optionButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 245, 214, 0.94)',
    borderColor: '#d9ae59',
    borderRadius: 22,
    borderWidth: 3,
    elevation: 3,
    justifyContent: 'center',
    minHeight: 78,
    paddingHorizontal: 18,
    paddingVertical: 14,
    shadowColor: '#9b7b45',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    width: '48%',
  },
  optionButtonDisabled: {
    opacity: 0.58,
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 18,
    justifyContent: 'space-between',
    width: '100%',
  },
  optionText: {
    color: '#242424',
    fontSize: 21,
    fontWeight: '800',
    lineHeight: 29,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: '#4f6f45',
    borderColor: '#4f6f45',
    borderRadius: 16,
    borderWidth: 2,
    elevation: 3,
    height: 68,
    justifyContent: 'center',
    paddingHorizontal: 22,
    shadowColor: '#8a7440',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    width: 236,
  },
  primaryButtonDisabled: {
    opacity: 0.58,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '900',
    lineHeight: 31,
    textAlign: 'center',
  },
  promptCard: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 251, 239, 0.94)',
    borderColor: '#e2c47d',
    borderRadius: 24,
    borderWidth: 3,
    elevation: 4,
    marginBottom: 18,
    paddingHorizontal: 24,
    paddingVertical: 20,
    shadowColor: '#927344',
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    width: '100%',
  },
  question: {
    color: '#5b5b5b',
    fontSize: 21,
    fontWeight: '800',
    lineHeight: 32,
    textAlign: 'center',
  },
  questionContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 48,
    zIndex: 1,
  },
  secondaryButton: {
    alignItems: 'center',
    backgroundColor: '#fff7df',
    borderColor: '#4f6f45',
    borderRadius: 16,
    borderWidth: 2,
    elevation: 2,
    height: 68,
    justifyContent: 'center',
    paddingHorizontal: 22,
    shadowColor: '#8a7440',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 7,
    width: 236,
  },
  secondaryButtonText: {
    color: '#4f6f45',
    fontSize: 24,
    fontWeight: '900',
    lineHeight: 31,
    textAlign: 'center',
  },
  title: {
    color: '#242424',
    fontSize: 34,
    fontWeight: '900',
    marginBottom: 12,
    textAlign: 'center',
  },
} satisfies SharedInferenceSpeakingStyles;
