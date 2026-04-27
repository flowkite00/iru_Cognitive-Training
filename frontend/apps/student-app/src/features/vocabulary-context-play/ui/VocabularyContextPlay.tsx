import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { UseVocabularyContextPlayResult } from '../model/useVocabularyContextPlay';

const KOREAN_TEXT = {
  title: '어휘 맥락 이해',
  intro:
    '문장을 읽고 밑줄 친 말의 뜻을 골라요. 답을 고른 뒤에는 왜 그렇게 생각했는지 10초 동안 말해요.',
  start: '시작하기',
  level: '단계',
  answerTime: '답변',
  sttTime: '말하기',
  sttPrompt: '왜 그렇게 생각했나요?',
  sttGuide: '지금은 STT 더미 수집 중이에요.',
  skipStt: '말하기 끝내기',
  doneTitle: '끝났어요!',
  doneDescription: '어휘 맥락 이해 놀이를 모두 마쳤어요.',
  nextGame: '다음 게임으로',
} as const;

export function VocabularyContextPlay({
  answerSecondsLeft,
  currentQuestion,
  finishSttStep,
  phase,
  selectOption,
  selectedOptionId,
  startGame,
  sttSecondsLeft,
  sttText,
}: UseVocabularyContextPlayResult) {
  return (
    <View style={styles.container}>
      {phase === 'intro' ? (
        <View style={styles.centerContent}>
          <Text style={styles.title}>{KOREAN_TEXT.title}</Text>
          <Text style={styles.description}>{KOREAN_TEXT.intro}</Text>
          <Pressable onPress={startGame} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
            <Text style={styles.primaryButtonText}>{KOREAN_TEXT.start}</Text>
          </Pressable>
        </View>
      ) : null}

      {phase === 'question' && currentQuestion ? (
        <View style={styles.questionContent}>
          <View style={styles.badgeRow}>
            <Text style={styles.badgeText}>
              {KOREAN_TEXT.level} {currentQuestion.level}
            </Text>
            <Text style={styles.badgeText}>
              {KOREAN_TEXT.answerTime} {answerSecondsLeft}s
            </Text>
          </View>

          <View style={styles.promptCard}>
            <Text style={styles.passage}>{renderPassage(currentQuestion.passage, currentQuestion.targetWord)}</Text>
            <Text style={styles.question}>{currentQuestion.question}</Text>
          </View>

          <View style={styles.optionGrid}>
            {currentQuestion.options.map((option) => (
              <Pressable
                key={option.id}
                onPress={() => selectOption(option.id)}
                style={({ pressed }) => [styles.optionButton, pressed && styles.pressed]}
              >
                <Text style={styles.optionText}>{option.text}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {phase === 'stt' ? (
        <View style={styles.centerContent}>
          <View style={styles.sttCard}>
            <Text style={styles.sttPrompt}>{KOREAN_TEXT.sttPrompt}</Text>
            <Text style={styles.sttGuide}>{KOREAN_TEXT.sttGuide}</Text>
            <Text style={styles.sttTimer}>
              {KOREAN_TEXT.sttTime} {sttSecondsLeft}s
            </Text>
            <Text style={styles.sttText}>{sttText}</Text>
            <Text style={styles.selectedText}>
              선택한 답: {selectedOptionId ? selectedOptionId.toUpperCase() : '시간 초과'}
            </Text>
          </View>

          <Pressable onPress={finishSttStep} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
            <Text style={styles.primaryButtonText}>{KOREAN_TEXT.skipStt}</Text>
          </Pressable>
        </View>
      ) : null}

      {phase === 'done' ? (
        <View style={styles.centerContent}>
          <Text style={styles.title}>{KOREAN_TEXT.doneTitle}</Text>
          <Text style={styles.description}>{KOREAN_TEXT.doneDescription}</Text>
          <Pressable
            onPress={() => router.replace('/games/language/inference-speaking')}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.primaryButtonText}>{KOREAN_TEXT.nextGame}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function renderPassage(passage: string, targetWord: string) {
  const targetIndex = passage.indexOf(targetWord);

  if (targetIndex < 0) {
    return passage;
  }

  return (
    <>
      {passage.slice(0, targetIndex)}
      <Text style={styles.targetWord}>{targetWord}</Text>
      {passage.slice(targetIndex + targetWord.length)}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 36,
  },
  title: {
    color: '#242424',
    fontSize: 30,
    fontWeight: '900',
    marginBottom: 14,
    textAlign: 'center',
  },
  description: {
    color: '#4d4d4d',
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 26,
    marginBottom: 26,
    maxWidth: 640,
    textAlign: 'center',
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 14,
    minWidth: 168,
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '800',
  },
  questionContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  badgeText: {
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 999,
    borderWidth: 2,
    color: '#242424',
    fontSize: 13,
    fontWeight: '800',
    overflow: 'hidden',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  promptCard: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 18,
    borderWidth: 2,
    marginBottom: 18,
    maxWidth: 660,
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  passage: {
    color: '#242424',
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 28,
    marginBottom: 12,
    textAlign: 'center',
  },
  targetWord: {
    textDecorationLine: 'underline',
  },
  question: {
    color: '#5b5b5b',
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
    maxWidth: 720,
  },
  optionButton: {
    alignItems: 'center',
    backgroundColor: '#fff5df',
    borderColor: '#242424',
    borderRadius: 14,
    borderWidth: 2,
    justifyContent: 'center',
    minHeight: 60,
    paddingHorizontal: 16,
    paddingVertical: 12,
    width: 240,
  },
  optionText: {
    color: '#242424',
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 20,
    textAlign: 'center',
  },
  sttCard: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 18,
    borderWidth: 2,
    marginBottom: 22,
    paddingHorizontal: 28,
    paddingVertical: 26,
  },
  sttPrompt: {
    color: '#242424',
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 8,
    textAlign: 'center',
  },
  sttGuide: {
    color: '#555555',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
  },
  sttTimer: {
    color: '#8b5e23',
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 8,
  },
  sttText: {
    color: '#242424',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  selectedText: {
    color: '#777777',
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
});
