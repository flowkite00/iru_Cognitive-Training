import { StyleSheet } from 'react-native';

import { sharedInferenceSpeakingStyles } from './InferenceSpeakingShared.styles';

export const styles = StyleSheet.create({
  ...sharedInferenceSpeakingStyles,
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
  clueText: {
    color: '#6b9d3e',
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 29,
    marginTop: 14,
    textAlign: 'center',
  },
  contentColumn: {
    alignItems: 'center',
    maxWidth: 860,
    width: '92%',
  },
  correctOptionButton: {
    backgroundColor: '#eef8e8',
    borderColor: '#5e9f35',
  },
  correctOptionText: {
    color: '#5e9f35',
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
    ...sharedInferenceSpeakingStyles.promptCard,
    marginBottom: 22,
    paddingHorizontal: 28,
    paddingVertical: 22,
    width: 680,
  },
  exampleClue: {
    color: '#6b9d3e',
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 28,
    marginBottom: 8,
    textAlign: 'center',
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
    fontSize: 23,
    fontWeight: '900',
    lineHeight: 32,
    marginBottom: 12,
    textAlign: 'center',
  },
  feedbackMessage: {
    color: '#3f3f3f',
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 29,
    marginBottom: 18,
    textAlign: 'center',
  },
  feedbackPanel: {
    ...sharedInferenceSpeakingStyles.promptCard,
    backgroundColor: 'rgba(255, 251, 239, 0.97)',
    paddingHorizontal: 28,
    paddingVertical: 22,
    width: 620,
  },
  feedbackOverlay: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    paddingHorizontal: 24,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 2,
  },
  feedbackTitle: {
    fontSize: 28,
    fontWeight: '900',
    lineHeight: 36,
    marginBottom: 8,
    textAlign: 'center',
  },
  passage: {
    color: '#242424',
    fontSize: 23,
    fontWeight: '800',
    lineHeight: 33,
    marginBottom: 14,
    textAlign: 'center',
  },
  title: {
    ...sharedInferenceSpeakingStyles.title,
    marginBottom: 12,
  },
  wrongOptionButton: {
    backgroundColor: '#fff1ef',
    borderColor: '#d84c3f',
  },
  wrongOptionText: {
    color: '#d84c3f',
  },
  wrongPanel: {
    borderColor: '#d84c3f',
  },
  wrongText: {
    color: '#d84c3f',
  },
});
