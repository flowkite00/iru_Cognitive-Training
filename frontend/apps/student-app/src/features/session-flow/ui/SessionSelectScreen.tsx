import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';

import elephantImage from '@/assets/images/session_elephant.png';

import { styles } from './SessionSelectScreen.styles';
import { startTrainingSession } from '../api';
import {
  getAgeSession,
  getTrainingSessionNo,
  saveLearningSessionSelection,
} from '../model/store';
import type { LearningSessionId } from '../types';

type SessionOption = {
  id: LearningSessionId;
  items: Array<{
    area: string;
    game: string;
    hint: string;
  }>;
};

const SESSION_OPTIONS: SessionOption[] = [
  {
    id: 'A',
    items: [
      { area: '\uC8FC\uC758\uB825', game: 'GO / NO-GO', hint: '\uC54C\uB9DE\uC740 \uADF8\uB9BC\uC77C \uB54C\uB9CC \uB20C\uB7EC\uC694' },
      { area: '\uAE30\uC5B5\uB825', game: 'N-Back', hint: '\uBC29\uAE08 \uBCF8 \uAC83\uC744 \uAE30\uC5B5\uD574\uC694' },
      { area: '\uC5B8\uC5B4 \uC778\uC9C0', game: '\uC774\uC57C\uAE30 \uC21C\uC11C \uB9DE\uCD94\uAE30', hint: '\uC774\uC57C\uAE30\uAC00 \uC5B4\uB5BB\uAC8C \uC774\uC5B4\uC9C0\uB294\uC9C0 \uACE8\uB77C\uC694' },
      { area: '\uBB38\uC81C \uD574\uACB0', game: '\uD558\uB178\uC774 \uD0D1', hint: '\uC21C\uC11C\uB97C \uC0DD\uAC01\uD558\uBA70 \uC62E\uACA8\uC694' },
    ],
  },
  {
    id: 'B',
    items: [
      { area: '\uC8FC\uC758\uB825', game: '\uC18C\uB9AC \uB098\uBA74 \uD0ED\uD558\uAE30', hint: '\uC18C\uB9AC\uAC00 \uB4E4\uB9AC\uBA74 \uBE60\uB974\uAC8C \uB20C\uB7EC\uC694' },
      { area: '\uAE30\uC5B5\uB825', game: '\uBD88 \uBC18\uC9DD\uC774\uAC8C \uD558\uAE30', hint: '\uBC18\uC9DD\uC778 \uC790\uB9AC\uB97C \uAE30\uC5B5\uD574\uC694' },
      { area: '\uC5B8\uC5B4 \uC778\uC9C0', game: '\uBC94\uC8FC\uD654 & \uC720\uC0AC\uB3C4 \uCC3E\uAE30', hint: '\uBE44\uC2B7\uD55C \uAC83\uB07C\uB9AC \uCC3E\uC544\uC694' },
      { area: '\uBB38\uC81C \uD574\uACB0', game: '\uB808\uC774\uBE10 \uB9E4\uD2B8\uB9AD\uC2A4', hint: '\uBE48\uCE78\uC5D0 \uB9DE\uB294 \uADF8\uB9BC\uC744 \uCC3E\uC544\uC694' },
    ],
  },
  {
    id: 'C',
    items: [
      { area: '\uC8FC\uC758\uB825', game: '\uD328\uD134 \uCC3E\uAE30', hint: '\uAC19\uC740 \uADDC\uCE59\uC744 \uCC3E\uC544\uC694' },
      { area: '\uAE30\uC5B5\uB825', game: '\uC21C\uC11C \uAC70\uAFB8\uB85C \uB9D0\uD558\uAE30', hint: '\uB4E4\uC740 \uC21C\uC11C\uB97C \uAC70\uAFB8\uB85C \uB5A0\uC62C\uB824\uC694' },
      { area: '\uC5B8\uC5B4 \uC778\uC9C0', game: '\uC0C1\uD669\uC5D0 \uB9DE\uB294 \uB9D0\uD558\uAE30', hint: '\uADF8\uB9BC\uC744 \uBCF4\uACE0 \uC54C\uB9DE\uAC8C \uB9D0\uD574\uC694' },
      { area: '\uBB38\uC81C \uD574\uACB0', game: '\uD37C\uC990 \uB9DE\uCD94\uAE30', hint: '\uC870\uAC01\uC744 \uB9DE\uCDB0 \uADF8\uB9BC\uC744 \uC644\uC131\uD574\uC694' },
    ],
  },
];

const NEXT_ROUTE = '/face-check' as Href;
const SCREEN_TEXT = {
  errorMissingChild: '\uC544\uB3D9 \uC815\uBCF4\uAC00 \uC5C6\uC5B4\uC694.',
  errorStartSession: '\uC138\uC158\uC744 \uC2DC\uC791\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694.',
  session: '\uC138\uC158',
  start: '\uC2DC\uC791\uD558\uAE30',
  subtitle: '\uD558\uACE0 \uC2F6\uC740 \uB180\uC774 \uBB36\uC74C\uC744 \uACE8\uB77C\uC8FC\uC138\uC694',
  title: '\uC624\uB298\uC740 \uC5B4\uB5A4 \uB180\uC774\uB97C \uD574\uBCFC\uAE4C\uC694?',
} as const;

export function SessionSelectScreen() {
  const [selectedSessionId, setSelectedSessionId] = useState<LearningSessionId>('A');
  const [pendingSessionId, setPendingSessionId] = useState<LearningSessionId | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const selectedSession =
    SESSION_OPTIONS.find((session) => session.id === selectedSessionId) ?? SESSION_OPTIONS[0];
  const isSubmitting = pendingSessionId !== null;

  const handleStartPress = async () => {
    if (isSubmitting) {
      return;
    }

    const ageSession = getAgeSession();

    if (!ageSession) {
      setErrorMessage(SCREEN_TEXT.errorMissingChild);
      return;
    }

    setErrorMessage(null);
    setPendingSessionId(selectedSession.id);
    try {
      const backendSession = await startTrainingSession(
        getTrainingSessionNo(selectedSession.id),
        ageSession.childId,
      );
      saveLearningSessionSelection(selectedSession.id, backendSession);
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
                accessibilityState={{
                  disabled: isSubmitting,
                  selected: selectedSession.id === session.id,
                }}
                disabled={isSubmitting}
                key={session.id}
                onPress={() => setSelectedSessionId(session.id)}
                style={({ pressed }) => [
                  styles.sessionButton,
                  selectedSession.id === session.id && styles.sessionButtonSelected,
                  isSubmitting && styles.sessionButtonDisabled,
                  pressed && !isSubmitting && styles.sessionButtonPressed,
                ]}
              >
                <Text numberOfLines={1} style={styles.sessionButtonPrefix}>
                  {SCREEN_TEXT.session}
                </Text>
                <Text numberOfLines={1} style={styles.sessionButtonId}>
                  {pendingSessionId === session.id ? '...' : session.id}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.detailCard}>
            <Text style={styles.detailTitle}>
              {SCREEN_TEXT.session} {selectedSession.id}\uC5D0\uC11C \uD574\uBCFC \uB180\uC774
            </Text>
            <View style={styles.detailGrid}>
              {selectedSession.items.map((item) => (
                <View key={item.area} style={styles.detailItem}>
                  <Text numberOfLines={1} style={styles.detailArea}>
                    {item.area}
                  </Text>
                  <Text numberOfLines={2} style={styles.detailGame}>
                    {item.game}
                  </Text>
                  <Text numberOfLines={2} style={styles.detailHint}>
                    {item.hint}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <Pressable
            accessibilityLabel={`${SCREEN_TEXT.session} ${selectedSession.id} ${SCREEN_TEXT.start}`}
            accessibilityRole="button"
            accessibilityState={{ disabled: isSubmitting }}
            disabled={isSubmitting}
            onPress={handleStartPress}
            style={({ pressed }) => [
              styles.startButton,
              isSubmitting && styles.sessionButtonDisabled,
              pressed && !isSubmitting && styles.startButtonPressed,
            ]}
          >
            <Text style={styles.startButtonText}>
              {SCREEN_TEXT.session} {selectedSession.id} {SCREEN_TEXT.start}
            </Text>
          </Pressable>

          <Text style={[styles.feedbackText, !errorMessage && styles.feedbackTextHidden]}>
            {errorMessage ?? ' '}
          </Text>
        </View>

        <View style={styles.characterArea} pointerEvents="none">
          <Image
            accessibilityIgnoresInvertColors
            source={elephantImage}
            style={styles.characterImage}
          />
        </View>
      </View>
    </View>
  );
}
