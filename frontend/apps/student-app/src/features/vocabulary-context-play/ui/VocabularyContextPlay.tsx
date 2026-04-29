import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { UseVocabularyContextPlayResult } from '../model/useVocabularyContextPlay';

const KOREAN_TEXT = {
  title: '어휘 맥락 이해',
  intro:
    '문장을 읽고 밑줄 친 말의 뜻을 골라요. 답을 고른 뒤에는 왜 그렇게 생각했는지 10초 동안 말해요.',
  start: '시작하기',
  sttTime: '말하기',
  sttPrompt: '왜 그렇게 생각했나요?',
  sttGuide: '생각한 이유를 말하면 자동으로 글자로 바뀌어요.',
  skipStt: '말하기 끝내기',
} as const;

export function VocabularyContextPlay({
  currentQuestion,
  finishSttStep,
  phase,
  selectOption,
  selectedOptionId,
  startGame,
  sttDebugText,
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
          <View style={styles.promptCard}>
            <Text style={styles.passage}>{currentQuestion.passage}</Text>
            <Text style={styles.question}>
              {renderTextWithTargetWord(currentQuestion.question, currentQuestion.targetWord)}
            </Text>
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
            {__DEV__ ? (
              <View style={styles.sttDebugBox}>
                <Text style={styles.sttDebugLabel}>DEBUG STT - 삭제 예정</Text>
                <Text style={styles.sttDebugText}>
                  {sttDebugText.length > 0 ? sttDebugText : '(인식된 텍스트 없음)'}
                </Text>
              </View>
            ) : null}
            <Text style={styles.selectedText}>
              선택한 답: {selectedOptionId ? selectedOptionId.toUpperCase() : '시간 초과'}
            </Text>
          </View>

          <Pressable onPress={finishSttStep} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
            <Text style={styles.primaryButtonText}>{KOREAN_TEXT.skipStt}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function renderTextWithTargetWord(text: string, targetWord: string) {
  const target = targetWord.trim();
  const targetIndex = target ? text.indexOf(target) : -1;

  if (targetIndex < 0) {
    return text;
  }

  return (
    <>
      {text.slice(0, targetIndex)}
      <Text style={styles.targetWord}>{target}</Text>
      {text.slice(targetIndex + target.length)}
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
    fontSize: 34,
    fontWeight: '900',
    marginBottom: 14,
    textAlign: 'center',
  },
  description: {
    color: '#4d4d4d',
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 31,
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
    fontSize: 19,
    fontWeight: '800',
  },
  questionContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 48,
  },
  promptCard: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 18,
    borderWidth: 2,
    marginBottom: 18,
    maxWidth: 860,
    paddingHorizontal: 24,
    paddingVertical: 20,
    width: '92%',
  },
  passage: {
    color: '#242424',
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 33,
    marginBottom: 16,
    textAlign: 'center',
  },
  targetWord: {
    color: '#242424',
    fontWeight: '900',
    textDecorationLine: 'underline',
  },
  question: {
    color: '#5b5b5b',
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 30,
    textAlign: 'center',
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 18,
    justifyContent: 'space-between',
    maxWidth: 920,
    width: '92%',
  },
  optionButton: {
    alignItems: 'center',
    backgroundColor: '#fff5df',
    borderColor: '#242424',
    borderRadius: 14,
    borderWidth: 2,
    justifyContent: 'center',
    minHeight: 78,
    paddingHorizontal: 18,
    paddingVertical: 14,
    width: '48%',
  },
  optionText: {
    color: '#242424',
    fontSize: 19,
    fontWeight: '800',
    lineHeight: 27,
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
    fontSize: 26,
    fontWeight: '900',
    marginBottom: 8,
    textAlign: 'center',
  },
  sttGuide: {
    color: '#555555',
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 25,
    marginBottom: 12,
    textAlign: 'center',
  },
  sttTimer: {
    color: '#8b5e23',
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 8,
  },
  sttText: {
    color: '#242424',
    fontSize: 19,
    fontWeight: '700',
    marginBottom: 8,
  },
  sttDebugBox: {
    alignSelf: 'stretch',
    backgroundColor: '#fff4b8',
    borderColor: '#e33535',
    borderRadius: 10,
    borderStyle: 'dashed',
    borderWidth: 2,
    marginBottom: 10,
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sttDebugLabel: {
    color: '#d02020',
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 5,
    textAlign: 'center',
  },
  sttDebugText: {
    color: '#242424',
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 24,
    textAlign: 'center',
  },
  selectedText: {
    color: '#777777',
    fontSize: 16,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
});
