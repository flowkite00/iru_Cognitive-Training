import {
  Animated,
  ImageBackground,
  Pressable,  Text,
  View,
} from 'react-native';

import { styles } from './NBackPlay.styles';
import type { UseNBackPlayResult } from '../model/useNBackPlay';

type NBackPlayProps = UseNBackPlayResult & {
  startPractice?: () => void;
};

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
  isPaused,
  introSnackImages,
  phase,
  recordResponse,
  resumeGame,
  snackScale,
  startGame,
  startPractice,
  backgroundImage,
}: NBackPlayProps) {
  if (phase === 'finished') {
    return <View style={styles.playAreaContent} />;
  }

  if (phase === 'intro') {
    return (
      <View style={styles.simpleIntroScreen}>
        <NBackIntroSection
          introSnackImages={introSnackImages}
          onPractice={startPractice}
          onStart={startGame}
        />
      </View>
    );
  }

  return (
    <ImageBackground
      imageStyle={styles.backgroundImage}
      resizeMode="cover"
      source={backgroundImage}
      style={styles.playAreaContent}
    >
      <View style={styles.overlay}>
        <View style={styles.instructionWrap}>
          <Text style={styles.backLevelText}>{currentBackLevel}-BACK</Text>
          <Animated.Text style={styles.instructionText}>
            {getBackLevelInstruction(currentBackLevel)}
          </Animated.Text>
        </View>

        <View style={styles.snackStage}>
          {phase === 'show' && currentSnack ? (
            <Pressable
              accessibilityHint={KOREAN_TEXT.tapHint}
              accessibilityLabel="current snack"
              accessibilityRole="button"
              disabled={isPaused}
              onPress={recordResponse}
              style={({ pressed }) => [
                styles.snackPressable,
                pressed && !isPaused && styles.snackTouchPressed,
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

      {isPaused ? (
        <View style={styles.pauseOverlay}>
          <View style={styles.pausePanel}>
            <Text style={styles.pauseTitle}>일시정지</Text>
            <Pressable
              accessibilityLabel="게임 계속 하기"
              accessibilityRole="button"
              onPress={resumeGame}
              style={({ pressed }) => [styles.resumeButton, pressed && styles.startButtonPressed]}
            >
              <Text style={styles.resumeButtonText}>게임 계속 하기</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </ImageBackground>
  );
}

type NBackIntroSectionProps = {
  introSnackImages: UseNBackPlayResult['introSnackImages'];
  onPractice?: () => void;
  onStart: () => void;
};

function NBackIntroSection({ introSnackImages, onPractice, onStart }: NBackIntroSectionProps) {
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

      <View style={styles.introButtonRow}>
        {onPractice ? (
          <Pressable
            accessibilityLabel="practice n-back game"
            accessibilityRole="button"
            onPress={onPractice}
            style={({ pressed }) => [styles.practiceButton, pressed && styles.startButtonPressed]}
          >
            <Text style={styles.practiceButtonText}>연습문제</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityLabel="start n-back game"
          accessibilityRole="button"
          onPress={onStart}
          style={({ pressed }) => [styles.startButton, pressed && styles.startButtonPressed]}
        >
          <Text style={styles.startButtonText}>{KOREAN_TEXT.start}</Text>
        </Pressable>
      </View>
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
            <Text
              adjustsFontSizeToFit
              numberOfLines={2}
              style={[styles.ruleSnackLabel, item.isCurrent && styles.ruleSnackCurrentLabel]}
            >
              {item.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
