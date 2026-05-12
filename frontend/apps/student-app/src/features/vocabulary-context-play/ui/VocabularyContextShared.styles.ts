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
    maxWidth: 860,
    width: '92%',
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
    backgroundColor: '#5a7f55',
    borderColor: '#f7d88f',
    borderRadius: 18,
    borderWidth: 2,
    elevation: 3,
    height: 58,
    justifyContent: 'center',
    paddingHorizontal: 18,
    shadowColor: '#9b7b45',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    width: 210,
  },
  primaryButtonDisabled: {
    opacity: 0.58,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 26,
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
    paddingHorizontal: 48,
  },
  secondaryButton: {
    alignItems: 'center',
    backgroundColor: '#fff7df',
    borderColor: '#e0b95f',
    borderRadius: 18,
    borderWidth: 2,
    elevation: 2,
    height: 58,
    justifyContent: 'center',
    paddingHorizontal: 18,
    shadowColor: '#9b7b45',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 7,
    width: 210,
  },
  secondaryButtonText: {
    color: '#242424',
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 26,
    textAlign: 'center',
  },
  targetWord: {
    color: '#242424',
    fontWeight: '900',
    textDecorationLine: 'underline',
  },
  title: {
    color: '#242424',
    fontSize: 34,
    fontWeight: '900',
    marginBottom: 12,
    textAlign: 'center',
  },
} satisfies SharedVocabularyContextStyles;
