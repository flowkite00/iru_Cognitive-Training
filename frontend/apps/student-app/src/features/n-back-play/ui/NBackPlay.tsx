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
    '\uAC04\uC2DD\uC774 \uD558\uB098\uC529 \uB098\uC640\uC694. \uC9C0\uAE08 \uAC04\uC2DD\uC774 \uC774\uC804 \uAC04\uC2DD\uACFC \uAC19\uC73C\uBA74 \uD074\uB9AD!',
  currentSnackLabel: '\uC9C0\uAE08 \uAC04\uC2DD(\uD074\uB9AD)',
  focusCue: '\uC774\uBC88 \uAC8C\uC784\uC740 \uB9E4\uC6B0 \uBE68\uB77C\uC694! \uC815\uC2E0\uC9D1\uC911!',
  previousSnackLabel: '\uD55C\uBC88 \uC804',
  skippedSnackLabel: '\uD55C\uBC88 \uC804',
  twoBackSnackLabel: '\uB450\uBC88 \uC804',
  oneBackTitle: '1-BACK',
  oneBackDescription: '\uC9C0\uAE08 \uAC04\uC2DD\uC774 \uD55C\uBC88 \uC804 \uAC04\uC2DD\uACFC \uAC19\uC73C\uBA74 \uD074\uB9AD!',
  twoBackTitle: '2-BACK',
  twoBackDescription: '\uC9C0\uAE08 \uAC04\uC2DD\uC774 \uB450\uBC88 \uC804 \uAC04\uC2DD\uACFC \uAC19\uC73C\uBA74 \uD074\uB9AD!',
  instructionFallback: '\uBC88 \uC804 \uAC04\uC2DD\uACFC \uAC19\uC73C\uBA74 \uD074\uB9AD!',
  start: '\uC2DC\uC791\uD558\uAE30',
  tapHint: '\uAC19\uC73C\uBA74 \uD0ED\uD558\uAE30',
  title: 'N-BACK - \uAC04\uC2DD \uB9DE\uCD94\uAE30',
} as const;

function getBackLevelInstruction(backLevel: number) {
  if (backLevel === 1) {
    return '\uD55C\uBC88 \uC804 \uAC04\uC2DD\uACFC \uAC19\uC73C\uBA74 \uD074\uB9AD!';
  }

  if (backLevel === 2) {
    return '\uB450\uBC88 \uC804 \uAC04\uC2DD\uACFC \uAC19\uC73C\uBA74 \uD074\uB9AD!';
  }

  return `${backLevel}${KOREAN_TEXT.instructionFallback}`;
}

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
  if (phase === 'finished') {
    return <View style={styles.playAreaContent} />;
  }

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
          <View style={styles.instructionPanel}>
            <View style={styles.backLevelBadge}>
              <Text style={styles.backLevelText}>{currentBackLevel}-BACK</Text>
            </View>
            <Animated.Text style={styles.instructionText}>
              {getBackLevelInstruction(currentBackLevel)}
            </Animated.Text>
          </View>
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

      <View style={styles.ruleCardRow}>
        <NBackRuleCard
          description={KOREAN_TEXT.oneBackDescription}
          items={[
            { image: introSnackImages[0], isTarget: true, label: KOREAN_TEXT.previousSnackLabel },
            { image: introSnackImages[0], isCurrent: true, label: KOREAN_TEXT.currentSnackLabel },
          ]}
          title={KOREAN_TEXT.oneBackTitle}
        />
        <NBackRuleCard
          description={KOREAN_TEXT.twoBackDescription}
          items={[
            { image: introSnackImages[1], isTarget: true, label: KOREAN_TEXT.twoBackSnackLabel },
            { image: introSnackImages[2], label: KOREAN_TEXT.skippedSnackLabel },
            { image: introSnackImages[1], isCurrent: true, label: KOREAN_TEXT.currentSnackLabel },
          ]}
          title={KOREAN_TEXT.twoBackTitle}
        />
      </View>
      <Text style={styles.focusCueText}>{KOREAN_TEXT.focusCue}</Text>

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

type NBackRuleCardProps = {
  description: string;
  items: {
    image: UseNBackPlayResult['introSnackImages'][number];
    isCurrent?: boolean;
    isTarget?: boolean;
    label: string;
  }[];
  title: string;
};

function NBackRuleCard({ description, items, title }: NBackRuleCardProps) {
  return (
    <View style={styles.ruleCard}>
      <Text style={styles.ruleCardTitle}>{title}</Text>
      <Text style={styles.ruleCardDescription}>{description}</Text>
      <View style={styles.ruleSnackRow}>
        {items.map((item, index) => (
          <View
            key={`${title}-snack-${index}`}
            style={[
              styles.ruleSnackItem,
              item.isTarget && styles.ruleSnackTarget,
              item.isCurrent && styles.ruleSnackCurrent,
            ]}
          >
            <Animated.Image source={item.image} style={styles.ruleSnackImage} />
            <Text style={[styles.ruleSnackLabel, item.isCurrent && styles.ruleSnackCurrentLabel]}>
              {item.label}
            </Text>
          </View>
        ))}
      </View>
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
    color: '#242424',
    fontSize: 22,
    fontWeight: '900',
    lineHeight: 29,
    textAlign: 'center',
  },
  instructionPanel: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderColor: '#242424',
    borderRadius: 18,
    borderWidth: 2,
    paddingBottom: 8,
    paddingHorizontal: 20,
    paddingTop: 11,
  },
  instructionWrap: {
    alignSelf: 'center',
    alignItems: 'center',
    position: 'absolute',
    top: '3%',
    zIndex: 2,
  },
  backLevelBadge: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 999,
    borderWidth: 2,
    justifyContent: 'center',
    marginBottom: 5,
    minWidth: 112,
    paddingHorizontal: 18,
    paddingVertical: 6,
  },
  backLevelText: {
    color: '#242424',
    fontSize: 20,
    fontWeight: '900',
  },
  introAreaText: {
    color: '#6b9d3e',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4,
  },
  introContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    maxWidth: 760,
    paddingHorizontal: 24,
    paddingVertical: 12,
    width: '100%',
  },
  introDescription: {
    color: '#4d4d4d',
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 24,
    marginBottom: 14,
    maxWidth: 680,
    textAlign: 'center',
  },
  focusCueText: {
    color: '#242424',
    fontSize: 16,
    fontWeight: '900',
    lineHeight: 22,
    marginBottom: 14,
    marginTop: -2,
    textAlign: 'center',
  },
  ruleCardRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    justifyContent: 'center',
    marginBottom: 16,
    maxWidth: 700,
  },
  ruleCard: {
    alignItems: 'center',
    borderColor: '#242424',
    borderRadius: 20,
    borderWidth: 2,
    height: 214,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    width: 330,
  },
  ruleCardDescription: {
    color: '#4d4d4d',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
    marginBottom: 10,
    marginTop: 4,
    textAlign: 'center',
  },
  ruleCardTitle: {
    color: '#242424',
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
  },
  ruleSnackCurrent: {
    backgroundColor: '#ffffff',
    borderColor: '#242424',
  },
  ruleSnackCurrentLabel: {
    color: '#242424',
  },
  ruleSnackImage: {
    height: 74,
    resizeMode: 'contain',
    width: 74,
  },
  ruleSnackItem: {
    alignItems: 'center',
    borderColor: 'transparent',
    borderRadius: 16,
    borderWidth: 2,
    height: 118,
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 8,
    width: 94,
  },
  ruleSnackLabel: {
    color: '#4d4d4d',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 4,
    textAlign: 'center',
  },
  ruleSnackRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
  },
  ruleSnackTarget: {
    backgroundColor: '#ffffff',
    borderColor: '#242424',
  },
  introTitle: {
    color: '#1d1d1b',
    fontSize: 30,
    fontWeight: '900',
    marginBottom: 8,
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
    paddingHorizontal: 18,
    paddingVertical: 10,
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

