import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { saveLearningSessionSelection } from '../model/store';
import type { LearningSessionId } from '../types';
import { styles } from './SessionSelectScreen.styles';

type SessionOption = {
  id: LearningSessionId;
};

const SESSION_OPTIONS: SessionOption[] = [
  { id: 'A' },
  { id: 'B' },
  { id: 'C' },
];

const NEXT_ROUTE = '/face-check' as Href;

export function SessionSelectScreen() {
  const handleSessionPress = (sessionId: LearningSessionId) => {
    saveLearningSessionSelection(sessionId);
    router.replace(NEXT_ROUTE);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.stage}>
        <View style={styles.bubbleTail} />

        <View style={styles.sessionBubble}>
          <Text style={styles.title}>오늘의 학습 세션</Text>
          <Text style={styles.subtitle}>시작할 세션을 선택해주세요</Text>

          <View style={styles.sessionRow}>
            {SESSION_OPTIONS.map((session) => (
              <Pressable
                accessibilityLabel={`세션 ${session.id} 선택`}
                accessibilityRole="button"
                key={session.id}
                onPress={() => handleSessionPress(session.id)}
                style={({ pressed }) => [
                  styles.sessionButton,
                  pressed && styles.sessionButtonPressed,
                ]}
              >
                <Text style={styles.sessionButtonPrefix}>세션</Text>
                <Text style={styles.sessionButtonId}>{session.id}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.characterArea} pointerEvents="none">
          <View style={styles.characterShadow} />
          <View style={styles.characterBody}>
            <View style={styles.characterFace}>
              <View style={styles.characterEyeLeft} />
              <View style={styles.characterEyeRight} />
              <View style={styles.characterMouth} />
            </View>
          </View>
          <Text style={styles.characterLabel}>캐릭터</Text>
        </View>
      </View>
    </View>
  );
}
