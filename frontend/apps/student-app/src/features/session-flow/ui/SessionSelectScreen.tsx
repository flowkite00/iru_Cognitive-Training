import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { startTrainingSession } from '../api';
import {
  getAgeSession,
  getTrainingSessionNo,
  saveLearningSessionSelection,
} from '../model/store';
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
const SCREEN_TEXT = {
  characterLabel: '\uCE90\uB9AD\uD130',
  errorMissingChild: '\uC544\uB3D9 \uC815\uBCF4\uAC00 \uC5C6\uC5B4\uC694.',
  errorStartSession: '\uC138\uC158\uC744 \uC2DC\uC791\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694.',
  session: '\uC138\uC158',
  subtitle: '\uC2DC\uC791\uD560 \uC138\uC158\uC744 \uC120\uD0DD\uD574\uC8FC\uC138\uC694',
  title: '\uC624\uB298\uC758 \uD559\uC2B5 \uC138\uC158',
} as const;

export function SessionSelectScreen() {
  const [pendingSessionId, setPendingSessionId] = useState<LearningSessionId | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSessionPress = async (sessionId: LearningSessionId) => {
    if (pendingSessionId) {
      return;
    }

    const ageSession = getAgeSession();

    if (!ageSession) {
      setErrorMessage(SCREEN_TEXT.errorMissingChild);
      return;
    }

    setErrorMessage(null);
    setPendingSessionId(sessionId);
    try {
      const backendSession = await startTrainingSession(
        getTrainingSessionNo(sessionId),
        ageSession.childId,
      );
      saveLearningSessionSelection(sessionId, backendSession);
      router.replace(NEXT_ROUTE);
    } catch {
      setErrorMessage(SCREEN_TEXT.errorStartSession);
    } finally {
      setPendingSessionId(null);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.stage}>
        <View style={styles.bubbleTail} />

        <View style={styles.sessionBubble}>
          <Text style={styles.title}>{SCREEN_TEXT.title}</Text>
          <Text style={styles.subtitle}>{SCREEN_TEXT.subtitle}</Text>

          <View style={styles.sessionRow}>
            {SESSION_OPTIONS.map((session) => (
              <Pressable
                accessibilityLabel={`${SCREEN_TEXT.session} ${session.id} \uC120\uD0DD`}
                accessibilityRole="button"
                accessibilityState={{ disabled: pendingSessionId !== null }}
                disabled={pendingSessionId !== null}
                key={session.id}
                onPress={() => handleSessionPress(session.id)}
                style={({ pressed }) => [
                  styles.sessionButton,
                  pendingSessionId !== null && styles.sessionButtonDisabled,
                  pressed && styles.sessionButtonPressed,
                ]}
              >
                <Text style={styles.sessionButtonPrefix}>{SCREEN_TEXT.session}</Text>
                <Text style={styles.sessionButtonId}>
                  {pendingSessionId === session.id ? '...' : session.id}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.feedbackText, !errorMessage && styles.feedbackTextHidden]}>
            {errorMessage ?? ' '}
          </Text>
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
          <Text style={styles.characterLabel}>{SCREEN_TEXT.characterLabel}</Text>
        </View>
      </View>
    </View>
  );
}
