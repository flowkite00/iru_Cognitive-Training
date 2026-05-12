import { StyleSheet } from 'react-native';

import { sharedVocabularyContextStyles } from './VocabularyContextShared.styles';

export const styles = StyleSheet.create({
  ...sharedVocabularyContextStyles,
  actionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    justifyContent: 'center',
  },
  areaText: {
    color: '#6b9d3e',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 4,
  },
  correctPanel: {
    borderColor: '#5e9f35',
  },
  correctText: {
    color: '#5e9f35',
  },
  description: {
    color: '#4d4d4d',
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 30,
    marginBottom: 18,
    maxWidth: 720,
    textAlign: 'center',
  },
  exampleAnswer: {
    color: '#6b9d3e',
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 28,
    textAlign: 'center',
  },
  exampleCard: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 251, 239, 0.95)',
    borderColor: '#e2c47d',
    borderRadius: 24,
    borderWidth: 3,
    elevation: 4,
    marginBottom: 22,
    paddingHorizontal: 28,
    paddingVertical: 22,
    shadowColor: '#927344',
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    width: 680,
  },
  exampleQuestion: {
    color: '#4d4d4d',
    fontSize: 21,
    fontWeight: '800',
    lineHeight: 30,
    marginBottom: 8,
    textAlign: 'center',
  },
  exampleSentence: {
    color: '#242424',
    fontSize: 25,
    fontWeight: '900',
    lineHeight: 34,
    marginBottom: 12,
    textAlign: 'center',
  },
  feedbackMessage: {
    color: '#3f3f3f',
    fontSize: 21,
    fontWeight: '700',
    lineHeight: 30,
    marginBottom: 22,
    textAlign: 'center',
  },
  feedbackTitle: {
    fontSize: 30,
    fontWeight: '900',
    lineHeight: 38,
    marginBottom: 10,
    textAlign: 'center',
  },
  passage: {
    color: '#242424',
    fontSize: 25,
    fontWeight: '900',
    lineHeight: 34,
    marginBottom: 16,
    textAlign: 'center',
  },
  wrongPanel: {
    borderColor: '#d84c3f',
  },
  wrongText: {
    color: '#d84c3f',
  },
});
