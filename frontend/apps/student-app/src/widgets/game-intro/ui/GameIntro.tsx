import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { GameIntroContent } from '@/src/entities/game';

type GameIntroProps = {
  content: GameIntroContent;
  onStart: () => void;
};

export function GameIntro({ content, onStart }: GameIntroProps) {
  return (
    <View style={styles.screen}>
      <View style={styles.frame}>
        <View style={styles.descriptionPanel}>
          <Text style={styles.title}>{content.title}</Text>
          <Text style={styles.description}>{content.description}</Text>
          {content.instruction ? <Text style={styles.instruction}>{content.instruction}</Text> : null}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={onStart}
          style={({ pressed }) => [styles.startButton, pressed && styles.startButtonPressed]}>
          <Text style={styles.startButtonText}>시작하기</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F7F7F3',
    padding: 20,
  },
  frame: {
    width: '100%',
    maxWidth: 420,
    minHeight: 260,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    borderWidth: 2,
    borderColor: '#222222',
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 28,
    paddingVertical: 32,
  },
  descriptionPanel: {
    width: '100%',
    minHeight: 140,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 2,
    borderColor: '#222222',
    borderRadius: 18,
    paddingHorizontal: 24,
    paddingVertical: 22,
  },
  title: {
    color: '#222222',
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  description: {
    color: '#333333',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  instruction: {
    color: '#666666',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  startButton: {
    width: '100%',
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#222222',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
  },
  startButtonPressed: {
    backgroundColor: '#EFEFEA',
    transform: [{ scale: 0.99 }],
  },
  startButtonText: {
    color: '#222222',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
});
