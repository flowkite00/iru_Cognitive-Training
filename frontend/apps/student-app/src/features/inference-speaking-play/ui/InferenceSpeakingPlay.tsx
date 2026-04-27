import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { UseInferenceSpeakingPlayResult } from '../model/useInferenceSpeakingPlay';

const KOREAN_TEXT = {
  title: '추론 질문 답하기',
  intro: '이야기를 읽고 단서를 연결해서 알맞은 답을 골라요. 이 게임은 4분 안에 진행돼요.',
  start: '시작하기',
  level: '단계',
  time: '남은 시간',
  doneTitle: '끝났어요!',
  doneDescription: '추론 질문 답하기를 모두 마쳤어요.',
  nextGame: '다음 게임으로',
} as const;

export function InferenceSpeakingPlay({
  currentQuestion,
  phase,
  secondsLeft,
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
          <View style={styles.badgeRow}>
            <Text style={styles.badgeText}>
              {KOREAN_TEXT.level} {currentQuestion.level}
            </Text>
            <Text style={styles.badgeText}>
              {KOREAN_TEXT.time} {secondsLeft}s
            </Text>
          </View>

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
      ) : null}

      {phase === 'done' ? (
        <View style={styles.centerContent}>
          <Text style={styles.title}>{KOREAN_TEXT.doneTitle}</Text>
          <Text style={styles.description}>{KOREAN_TEXT.doneDescription}</Text>
          <Pressable
            onPress={() => router.replace('/games/language/situational-speaking')}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.primaryButtonText}>{KOREAN_TEXT.nextGame}</Text>
          </Pressable>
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
    backgroundColor: '#fff1e8',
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
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
});

