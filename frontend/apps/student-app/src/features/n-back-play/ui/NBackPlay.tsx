import {
  Animated,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { UseNBackPlayResult } from '../model/useNBackPlay';

const KOREAN_TEXT = {
  area: '기억력',
  description:
    '간식이 하나씩 나와요. 지금 간식이 이전 간식과 같으면 클릭!',
  currentSnackLabel: '지금 간식(클릭)',
  focusCue: '이번 게임은 매우 빨라요! 정신집중!',
  previousSnackLabel: '한번 전',
  skippedSnackLabel: '한번 전',
  twoBackSnackLabel: '두번 전',
  oneBackTitle: '1-BACK',
  oneBackDescription: '지금 간식이 한번 전 간식과 같으면 클릭!',
  twoBackTitle: '2-BACK',
  twoBackDescription: '지금 간식이 두번 전 간식과 같으면 클릭!',
  instructionFallback: '번 전 간식과 같으면 클릭!',
  start: '시작하기',
  tapHint: '같으면 탭하기',
  title: 'N-BACK - 간식 맞추기',
} as const;

function getBackLevelInstruction(backLevel: number) {
  if (backLevel === 1) {
    return '한번 전 간식과 같으면 클릭!';
  }

  if (backLevel === 2) {
    return '두번 전 간식과 같으면 클릭!';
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
      style={styles.playAreaContent}
    >
      <View style={styles.overlay}>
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

        <View style={styles.snackStage}>
          {phase === 'show' && currentSnack ? (
            <Pressable
              accessibilityHint={KOREAN_TEXT.tapHint}
              accessibilityLabel="current snack"
              accessibilityRole="button"
              onPress={recordResponse}
              style={({ pressed }) => [
                styles.snackPressable,
                pressed && styles.snackTouchPressed,
                hasSubmittedResponse && styles.snackPressed,
              ]}
            >
              <Animated.Image
                source={currentSnack}
                style={[
                  styles.snackImage,
                  { transform: [{ scale: snackScale }] },
                ]}
              />
            </Pressable>
          ) : (
            <View style={styles.blankStage} />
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

