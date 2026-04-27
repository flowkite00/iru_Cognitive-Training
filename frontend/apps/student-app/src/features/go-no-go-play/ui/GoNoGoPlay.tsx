import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import blueBalloonImage from '@/assets/images/games/attention/go_nogo_blue_balloon.png';
import redBalloonImage from '@/assets/images/games/attention/go_nogo_red_balloon.png';

import type { UseGoNoGoPlayResult } from '../model/useGoNoGoPlay';

const KOREAN_TEXT = {
  area: '\uC8FC\uC758\uB825',
  title: 'GO & NO GO',
  description:
    'GO\uAC00 \uB098\uC624\uBA74 \uBE68\uAC04 \uD48D\uC120\uC744 \uB204\uB974\uACE0, NO GO\uAC00 \uB098\uC624\uBA74 \uD30C\uB780 \uD48D\uC120\uC744 \uBCF4\uACE0 \uAE30\uB2E4\uB824\uC694.',
  start: '\uC2DC\uC791\uD558\uAE30',
  fixationGuide: '\uAC00\uC6B4\uB370\uB97C \uC798 \uBCF4\uACE0 \uC900\uBE44\uD574\uC694.',
  goGuide: '\uBE68\uAC04 \uD48D\uC120\uC774 \uB098\uC654\uC5B4\uC694! \uD48D\uC120\uC744 \uB20C\uB7EC\uC694.',
  noGoGuide: '\uD30C\uB780 \uD48D\uC120\uC774 \uB098\uC654\uC5B4\uC694. \uB204\uB974\uC9C0 \uB9D0\uACE0 \uAE30\uB2E4\uB824\uC694.',
  goLabel: 'GO',
  noGoLabel: 'NO GO',
  correct: '\uCC38 \uC798\uD588\uC5B4\uC694!',
  retry: '\uD55C \uBC88 \uB354 \uD574\uBD10\uC694!',
  doneTitle: '\uB05D\uB0AC\uC5B4\uC694!',
  doneDescription: 'GO / NO GO \uB180\uC774\uB97C \uBAA8\uB450 \uB9C8\uCCE4\uC5B4\uC694.',
  restart: '\uB2E4\uC2DC\uD558\uAE30',
} as const;

export function GoNoGoPlay({
  currentTrial,
  feedbackText,
  feedbackTone,
  phase,
  startGame,
  handleStimulusPress,
}: UseGoNoGoPlayResult) {
  const isGoTrial = currentTrial?.stimulusType === 'GO';
  const balloonImage = isGoTrial ? redBalloonImage : blueBalloonImage;

  return (
    <View style={styles.container}>
      {phase === 'intro' ? (
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
          <Text style={styles.title}>{KOREAN_TEXT.title}</Text>
          <Text style={styles.description}>{KOREAN_TEXT.description}</Text>

          <View style={styles.balloonPreviewRow}>
            <Image contentFit="contain" source={redBalloonImage} style={styles.previewImage} />
            <Image contentFit="contain" source={blueBalloonImage} style={styles.previewImage} />
          </View>

          <Pressable onPress={startGame} style={({ pressed }) => [styles.startButton, pressed && styles.pressed]}>
            <Text style={styles.startButtonText}>{KOREAN_TEXT.start}</Text>
          </Pressable>
        </View>
      ) : null}

      {phase === 'fixation' ? (
        <View style={styles.centerContent}>
          <Text style={styles.fixation}>+</Text>
          <Text style={styles.helperText}>{KOREAN_TEXT.fixationGuide}</Text>
        </View>
      ) : null}

      {phase === 'stimulus' && currentTrial ? (
        <View style={styles.centerContent}>
          <Pressable
            onPress={handleStimulusPress}
            style={({ pressed }) => [styles.stimulusButton, pressed && styles.pressed]}
          >
            <Image contentFit="contain" source={balloonImage} style={styles.stimulusImage} />
          </Pressable>
          <Text style={styles.helperText}>{isGoTrial ? KOREAN_TEXT.goGuide : KOREAN_TEXT.noGoGuide}</Text>
        </View>
      ) : null}

      {phase === 'feedback' ? (
        <View style={styles.centerContent}>
          <View
            style={[
              styles.feedbackBadge,
              feedbackTone === 'correct' ? styles.feedbackCorrect : styles.feedbackWrong,
            ]}
          >
            <Text style={styles.feedbackBadgeText}>
              {feedbackTone === 'correct' ? KOREAN_TEXT.correct : KOREAN_TEXT.retry}
            </Text>
          </View>
          <Text style={styles.feedbackText}>{feedbackText}</Text>
        </View>
      ) : null}

      {phase === 'done' ? (
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
          <Text style={styles.title}>{KOREAN_TEXT.doneTitle}</Text>
          <Text style={styles.description}>{KOREAN_TEXT.doneDescription}</Text>

          <Pressable onPress={startGame} style={({ pressed }) => [styles.startButton, pressed && styles.pressed]}>
            <Text style={styles.startButtonText}>{KOREAN_TEXT.restart}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  centerContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  areaText: {
    color: '#6b9d3e',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 10,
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
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 28,
    marginBottom: 28,
    maxWidth: 560,
    textAlign: 'center',
  },
  balloonPreviewRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 44,
    marginBottom: 28,
  },
  previewImage: {
    height: 142,
    width: 100,
  },
  startButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 16,
    minWidth: 180,
    paddingHorizontal: 28,
    paddingVertical: 16,
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  fixation: {
    color: '#242424',
    fontSize: 72,
    fontWeight: '900',
    lineHeight: 88,
    marginBottom: 12,
  },
  helperText: {
    color: '#646464',
    fontSize: 17,
    fontWeight: '600',
    marginTop: 18,
    maxWidth: 520,
    textAlign: 'center',
  },
  stimulusButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 320,
    minWidth: 240,
  },
  stimulusImage: {
    height: 300,
    width: 210,
  },
  feedbackBadge: {
    borderRadius: 999,
    marginBottom: 18,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  feedbackCorrect: {
    backgroundColor: '#dff2cf',
  },
  feedbackWrong: {
    backgroundColor: '#ffe0d3',
  },
  feedbackBadgeText: {
    color: '#242424',
    fontSize: 18,
    fontWeight: '800',
  },
  feedbackText: {
    color: '#313131',
    fontSize: 20,
    fontWeight: '700',
    maxWidth: 560,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
