import {
  Animated,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { UseNBackPlayResult } from '../model/useNBackPlay';

const SHOW_DEBUG_BORDERS = false;

const KOREAN_TEXT = {
  area: '\uAE30\uC5B5\uB825',
  description:
    '\uD654\uBA74\uC5D0 \uB098\uC628 \uAC04\uC2DD\uC774 \uBA87 \uC7A5\uBA74 \uC804\uC5D0 \uB098\uC654\uB358 \uAC04\uC2DD\uACFC \uAC19\uC73C\uBA74 \uD0ED\uD574\uC8FC\uC138\uC694.',
  hint1: '\uAC04\uC2DD\uC774 \uB098\uC624\uBA74 \uBA3C\uC800 \uAE30\uC5B5\uD574\uC694.',
  hint2: '\uC774\uC804 \uAC04\uC2DD\uACFC \uAC19\uB2E4\uACE0 \uC0DD\uAC01\uD558\uBA74 \uD654\uBA74\uC744 \uD0ED\uD574\uC694.',
  instruction: '\uC7A5\uBA74 \uC804 \uAC04\uC2DD\uACFC \uAC19\uC73C\uBA74 \uD0ED\uD574\uC8FC\uC138\uC694',
  start: '\uC2DC\uC791\uD558\uAE30',
  tapHint: '\uAC19\uC73C\uBA74 \uD0ED\uD558\uAE30',
  title: 'N-BACK',
} as const;

export function NBackPlay({
  currentBackLevel,
  currentSnack,
  hasSubmittedResponse,
  introSnackImages,
  phase,
  recordResponse,
  snackScale,
  startGame,
  storeImage,
}: UseNBackPlayResult) {
  if (phase === 'intro') {
    return (
      <View style={styles.simpleIntroScreen}>
        <NBackIntroSection introSnackImages={introSnackImages} onStart={startGame} />
      </View>
    );
  }

  return (
    <ImageBackground
      imageStyle={styles.storeImage}
      resizeMode="contain"
      source={storeImage}
      style={[styles.playAreaContent, SHOW_DEBUG_BORDERS && styles.debugPlayArea]}
    >
      <View style={[styles.overlay, SHOW_DEBUG_BORDERS && styles.debugOverlay]}>
        <View style={styles.instructionWrap}>
          <View style={styles.backLevelBadge}>
            <Text style={styles.backLevelText}>{currentBackLevel}-BACK</Text>
          </View>
          <Animated.Text style={styles.instructionText}>
            {currentBackLevel}
            {KOREAN_TEXT.instruction}
          </Animated.Text>
        </View>

        <View style={[styles.snackStage, SHOW_DEBUG_BORDERS && styles.debugSnackStage]}>
          {phase === 'show' && currentSnack ? (
            <Pressable
              accessibilityHint={KOREAN_TEXT.tapHint}
              accessibilityLabel="current snack"
              accessibilityRole="button"
              onPress={recordResponse}
              style={({ pressed }) => [
                styles.snackPressable,
                SHOW_DEBUG_BORDERS && styles.debugSnackPressable,
                pressed && styles.snackTouchPressed,
                hasSubmittedResponse && styles.snackPressed,
              ]}
            >
              {hasSubmittedResponse ? <View style={styles.tapFeedbackRing} /> : null}
              <Animated.Image
                source={currentSnack}
                style={[
                  styles.snackImage,
                  { transform: [{ scale: snackScale }] },
                  SHOW_DEBUG_BORDERS && styles.debugSnackImage,
                ]}
              />
            </Pressable>
          ) : (
            <View style={[styles.blankStage, SHOW_DEBUG_BORDERS && styles.debugBlankStage]} />
          )}
        </View>
      </View>
    </ImageBackground>
  );
}

type NBackIntroSectionProps = {
  introSnackImages: UseNBackPlayResult['introSnackImages'];
  onStart: () => void;
};

function NBackIntroSection({ introSnackImages, onStart }: NBackIntroSectionProps) {
  return (
    <View style={styles.introContainer}>
      <Text style={styles.introAreaText}>{KOREAN_TEXT.area}</Text>
      <Text style={styles.introTitle}>{KOREAN_TEXT.title}</Text>
      <Text style={styles.introDescription}>{KOREAN_TEXT.description}</Text>

      <View style={styles.introPreviewRow}>
        {introSnackImages.map((snackImage, index) => (
          <View key={`snack-preview-${index}`} style={styles.introSnackPreview}>
            <Animated.Image source={snackImage} style={styles.introSnackImage} />
          </View>
        ))}
      </View>

      <View style={styles.introHintList}>
        <Text style={styles.introHintText}>- {KOREAN_TEXT.hint1}</Text>
        <Text style={styles.introHintText}>- {KOREAN_TEXT.hint2}</Text>
      </View>

      <Pressable
        accessibilityLabel="start n-back game"
        accessibilityRole="button"
        onPress={onStart}
        style={({ pressed }) => [styles.startButton, pressed && styles.startButtonPressed]}
      >
        <Text style={styles.startButtonText}>{KOREAN_TEXT.start}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  blankStage: {
    height: 220,
    width: 220,
  },
  debugBlankStage: {
    borderColor: '#faad14',
    borderWidth: 2,
  },
  debugOverlay: {
    borderColor: '#1677ff',
    borderWidth: 2,
  },
  debugPlayArea: {
    borderColor: '#ff4d4f',
    borderWidth: 2,
  },
  debugSnackImage: {
    borderColor: '#fa8c16',
    borderWidth: 2,
  },
  debugSnackPressable: {
    borderColor: '#36cfc9',
    borderWidth: 2,
  },
  debugSnackStage: {
    borderColor: '#52c41a',
    borderWidth: 2,
  },
  instructionText: {
    color: '#7a4a1d',
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
  },
  instructionWrap: {
    alignSelf: 'center',
    alignItems: 'center',
    position: 'absolute',
    top: '4%',
    zIndex: 2,
  },
  backLevelBadge: {
    alignItems: 'center',
    backgroundColor: '#fff2a8',
    borderColor: '#7a4a1d',
    borderRadius: 999,
    borderWidth: 2,
    justifyContent: 'center',
    marginBottom: 8,
    minWidth: 112,
    paddingHorizontal: 18,
    paddingVertical: 7,
  },
  backLevelText: {
    color: '#7a4a1d',
    fontSize: 20,
    fontWeight: '900',
  },
  introAreaText: {
    color: '#8a7f53',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 10,
  },
  introContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    maxWidth: 920,
    paddingHorizontal: 40,
    paddingVertical: 28,
    width: '100%',
  },
  introDescription: {
    color: '#4d4d4d',
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 28,
    marginBottom: 24,
    maxWidth: 840,
    textAlign: 'center',
  },
  introHintList: {
    gap: 8,
    marginBottom: 28,
  },
  introHintText: {
    color: '#5b5340',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  introPreviewRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 28,
    justifyContent: 'center',
    marginBottom: 24,
  },
  introSnackImage: {
    height: 188,
    resizeMode: 'contain',
    width: 188,
  },
  introSnackPreview: {
    alignItems: 'center',
    height: 148,
    justifyContent: 'center',
    width: 148,
  },
  introTitle: {
    color: '#1d1d1b',
    fontSize: 34,
    fontWeight: '900',
    marginBottom: 14,
    textAlign: 'center',
  },
  overlay: {
    alignItems: 'center',
    flex: 1,
    width: '100%',
  },
  playAreaContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'flex-end',
    paddingBottom: '0%',
    paddingHorizontal: '0%',
    paddingTop: '0%',
  },
  simpleIntroScreen: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  snackImage: {
    height: 220,
    resizeMode: 'contain',
    width: 220,
  },
  snackPressable: {
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ translateX: 6 }],
  },
  snackPressed: {
    opacity: 1,
  },
  snackStage: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingBottom: '6%',
    width: '100%',
  },
  snackTouchPressed: {
    opacity: 0.82,
  },
  tapFeedbackRing: {
    backgroundColor: 'rgba(255, 232, 102, 0.38)',
    borderColor: '#f0b429',
    borderRadius: 160,
    borderWidth: 8,
    height: 300,
    position: 'absolute',
    width: 300,
  },
  startButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 16,
    minWidth: 200,
    paddingHorizontal: 28,
    paddingVertical: 16,
  },
  startButtonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  storeImage: {
    transform: [{ scaleX: 1.16 }, { scaleY: 1.09 }, { translateY: 20 }],
  },
});

