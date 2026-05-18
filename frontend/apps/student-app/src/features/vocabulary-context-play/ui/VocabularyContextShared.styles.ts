import type { ImageStyle, TextStyle, ViewStyle } from 'react-native';

type SharedVocabularyContextStyles = {
  backgroundImage: ImageStyle;
  centerContent: ViewStyle;
  container: ViewStyle;
  feedbackPanel: ViewStyle;
  optionButton: ViewStyle;
  optionButtonDisabled: ViewStyle;
  optionGrid: ViewStyle;
  optionText: TextStyle;
  pressed: ViewStyle;
  playBackgroundLoadingScreen: ViewStyle;
  preloadBackgroundImage: ImageStyle;
  primaryButton: ViewStyle;
  primaryButtonDisabled: ViewStyle;
  primaryButtonText: TextStyle;
  promptCard: ViewStyle;
  question: TextStyle;
  questionContent: ViewStyle;
  secondaryButton: ViewStyle;
  secondaryButtonText: TextStyle;
  targetWord: TextStyle;
  title: TextStyle;
};

export const sharedVocabularyContextStyles = {
  backgroundImage: {
    height: '100%',
    opacity: 0.75,
    width: '100%',
  },
  centerContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 36,
  },
  container: {
    flex: 1,
  },
  feedbackPanel: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 251, 239, 0.95)',
    borderColor: '#e2c47d',
    borderRadius: 24,
    borderWidth: 3,
    elevation: 4,
    maxWidth: 540,
    paddingHorizontal: 34,
    paddingVertical: 28,
    shadowColor: '#927344',
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
  optionButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 245, 214, 0.94)',
    borderColor: '#d9ae59',
    borderRadius: 22,
    borderWidth: 3,
    elevation: 3,
    justifyContent: 'center',
    minHeight: 86,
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
    gap: 20,
    justifyContent: 'space-between',
    maxWidth: 1040,
    width: '88%',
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
  playBackgroundLoadingScreen: {
    backgroundColor: '#fff6e6',
    flex: 1,
    position: 'relative',
  },
  preloadBackgroundImage: {
    bottom: 0,
    left: 0,
    opacity: 0,
    position: 'absolute',
    right: 0,
    top: 0,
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
    paddingHorizontal: 18,
    shadowColor: '#6d7d45',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.22,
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
    maxWidth: 860,
    paddingHorizontal: 24,
    paddingVertical: 20,
    shadowColor: '#927344',
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    width: '92%',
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
    paddingHorizontal: 40,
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
    paddingHorizontal: 18,
    shadowColor: '#9b7b45',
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
  targetWord: {
    backgroundColor: '#fff1a8',
    color: '#242424',
    fontWeight: '900',
    textDecorationColor: '#242424',
    textDecorationLine: 'underline',
    textDecorationStyle: 'solid',
  },
  title: {
    color: '#242424',
    fontSize: 44,
    fontWeight: '900',
    marginBottom: 15,
    textAlign: 'center',
  },
} satisfies SharedVocabularyContextStyles;
