import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { UseInferenceSpeakingPlayResult } from '../model/useInferenceSpeakingPlay';

const KOREAN_TEXT = {
  title: '추론 질문 답하기 - 왜 그랬을까요?',
  intro: '이야기를 읽고 단서를 연결해서 알맞은 답을 골라요. 이 게임은 4분 안에 진행돼요.',
  start: '시작하기',
} as const;

export function InferenceSpeakingPlay({
  currentQuestion,
  phase,
  selectOption,
  startGame,
}: UseInferenceSpeakingPlayResult) {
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
          <View style={styles.contentColumn}>
            <View style={styles.promptCard}>
              <Text style={styles.passage}>{currentQuestion.passage}</Text>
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
        </View>
      ) : null}
    </View>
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
  contentColumn: {
    maxWidth: 920,
    width: '92%',
  },
  promptCard: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 18,
    borderWidth: 2,
    marginBottom: 18,
    paddingHorizontal: 24,
    paddingVertical: 20,
    width: '100%',
  },
  passage: {
    color: '#242424',
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 33,
    marginBottom: 16,
    textAlign: 'center',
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
    width: '100%',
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
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
});

