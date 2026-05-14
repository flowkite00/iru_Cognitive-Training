import { Image } from 'expo-image';
import {
  Animated,
  Pressable,  Text,
  View,
} from 'react-native';

import leftArrowImage from '@/assets/images/left_arrow.png';
import rightArrowImage from '@/assets/images/right_arrow.png';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';

import { styles } from './NBackPlay.styles';
import type { NBackDifficultyLevel } from '../model/types';
import type { UseNBackPlayResult } from '../model/useNBackPlay';

type NBackPlayProps = UseNBackPlayResult & {
  startPractice?: () => void;
};

const KOREAN_TEXT = {
  area: '기억력',
  description:
    '바로 전 간식과 같으면 눌러요. 다르면 기다려요.',
  currentSnackLabel: '지금',
  previousSnackLabel: '바로 전',
  oneBackTitle: '1-BACK',
  twoBackTitle: '2-BACK',
  twoBackDescription: '2칸 전 간식과 같으면 눌러요',
  twoStepsBackLabel: '2칸 전',
  oneStepBackLabel: '1칸 전',
  oneBackDescription: '같으면 톡!',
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
  backgroundImage,
  canRecordResponse,
  currentBackLevel,
  currentSnack,
  debugDifficultyLevel,
  hasSubmittedResponse,
  introBackLevel,
  introDifficultyLevel,
  isPaused,
  introSnackImages,
  phase,
  recordResponse,
  resumeGame,
  selectDebugDifficultyLevel,
  snackScale,
  startGame,
  startPractice,
}: NBackPlayProps) {
  if (phase === 'finished') {
    return <View style={styles.playAreaContent} />;
  }

  if (phase === 'intro') {
    return (
      <View style={styles.simpleIntroScreen}>
        <HiddenMountedImages sources={[backgroundImage]} />
        <NBackIntroSection
          debugDifficultyLevel={debugDifficultyLevel}
          introBackLevel={introBackLevel}
          introDifficultyLevel={introDifficultyLevel}
          introSnackImages={introSnackImages}
          onDebugDifficultyChange={selectDebugDifficultyLevel}
          onPractice={startPractice}
          onStart={startGame}
        />
      </View>
    );
  }

  return (
    <View style={styles.playAreaContent}>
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
              disabled={!canRecordResponse}
              onPress={recordResponse}
              style={({ pressed }) => [
                styles.snackPressable,
                pressed && canRecordResponse && styles.snackTouchPressed,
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
    </View>
  );
}

type NBackIntroSectionProps = {
  debugDifficultyLevel: UseNBackPlayResult['debugDifficultyLevel'];
  introBackLevel: UseNBackPlayResult['introBackLevel'];
  introDifficultyLevel: UseNBackPlayResult['introDifficultyLevel'];
  introSnackImages: UseNBackPlayResult['introSnackImages'];
  onDebugDifficultyChange: (difficultyLevel: NBackDifficultyLevel) => void;
  onPractice?: () => void;
  onStart: () => void;
};

function NBackIntroSection({
  debugDifficultyLevel,
  introBackLevel,
  introDifficultyLevel,
  introSnackImages,
  onDebugDifficultyChange,
  onPractice,
  onStart,
}: NBackIntroSectionProps) {
  const ruleCard = getIntroRuleCard(introBackLevel, introSnackImages);

  return (
    <View style={styles.introContainer}>
      <Text style={styles.introAreaText}>{KOREAN_TEXT.area}</Text>
      <Text style={styles.introTitle}>{KOREAN_TEXT.title}</Text>
      <Text style={styles.introDescription}>{KOREAN_TEXT.description}</Text>

      {__DEV__ ? (
        <DebugDifficultySelector
          selectedDifficultyLevel={introDifficultyLevel}
          sourceDifficultyLevel={debugDifficultyLevel}
          onSelect={onDebugDifficultyChange}
        />
      ) : null}

      <View style={styles.ruleCardRow}>
        <NBackRuleCard
          description={ruleCard.description}
          items={ruleCard.items}
          title={ruleCard.title}
        />
      </View>

      <View style={styles.introButtonRow}>
        {onPractice ? (
          <Pressable
            accessibilityLabel="practice n-back game"
            accessibilityRole="button"
            onPress={onPractice}
            style={({ pressed }) => [styles.arrowButton, pressed && styles.startButtonPressed]}
          >
            <Image
              contentFit="contain"
              pointerEvents="none"
              source={leftArrowImage}
              style={styles.arrowButtonImage}
            />
            <Text style={styles.arrowButtonLabel}>연습문제</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityLabel="start n-back game"
          accessibilityRole="button"
          onPress={onStart}
          style={({ pressed }) => [styles.arrowButton, pressed && styles.startButtonPressed]}
        >
          <Image
            contentFit="contain"
            pointerEvents="none"
            source={rightArrowImage}
            style={styles.arrowButtonImage}
          />
          <Text style={styles.arrowButtonLabel}>{KOREAN_TEXT.start}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function DebugDifficultySelector({
  selectedDifficultyLevel,
  sourceDifficultyLevel,
  onSelect,
}: {
  selectedDifficultyLevel: NBackDifficultyLevel;
  sourceDifficultyLevel: NBackDifficultyLevel | null;
  onSelect: (difficultyLevel: NBackDifficultyLevel) => void;
}) {
  return (
    <View style={styles.debugDifficultyRow}>
      {[
        { label: 'Lv 1-2: 1BACK', value: 1 },
        { label: 'Lv 3: 2BACK', value: 3 },
      ].map((option) => {
        const isSelected =
          option.value === 3
            ? selectedDifficultyLevel === 3
            : selectedDifficultyLevel === 1 || selectedDifficultyLevel === 2;

        return (
          <Pressable
            accessibilityLabel={`debug n-back difficulty ${option.value}`}
            accessibilityRole="button"
            key={option.value}
            onPress={() => onSelect(option.value as NBackDifficultyLevel)}
            style={({ pressed }) => [
              styles.debugDifficultyButton,
              isSelected && styles.debugDifficultyButtonSelected,
              pressed && styles.startButtonPressed,
            ]}
          >
            <Text
              style={[
                styles.debugDifficultyButtonText,
                isSelected && styles.debugDifficultyButtonTextSelected,
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
      <Text style={styles.debugDifficultyHint}>
        {sourceDifficultyLevel == null ? 'backend' : 'debug'} difficulty {selectedDifficultyLevel}
      </Text>
    </View>
  );
}

function getIntroRuleCard(
  introBackLevel: UseNBackPlayResult['introBackLevel'],
  introSnackImages: UseNBackPlayResult['introSnackImages'],
) {
  if (introBackLevel === 2) {
    return {
      description: KOREAN_TEXT.twoBackDescription,
      items: [
        { image: introSnackImages[0], isTarget: true, label: KOREAN_TEXT.twoStepsBackLabel },
        { image: introSnackImages[1], label: KOREAN_TEXT.oneStepBackLabel },
        { image: introSnackImages[0], isCurrent: true, label: KOREAN_TEXT.currentSnackLabel },
      ],
      title: KOREAN_TEXT.twoBackTitle,
    };
  }

  return {
    description: KOREAN_TEXT.oneBackDescription,
    items: [
      { image: introSnackImages[0], isTarget: true, label: KOREAN_TEXT.previousSnackLabel },
      { image: introSnackImages[0], isCurrent: true, label: KOREAN_TEXT.currentSnackLabel },
    ],
    title: KOREAN_TEXT.oneBackTitle,
  };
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
  const isCompact = items.length > 2;

  return (
    <View style={styles.ruleCard}>
      <Text style={styles.ruleCardTitle}>{title}</Text>
      <Text style={styles.ruleCardDescription}>{description}</Text>
      <View style={[styles.ruleSnackRow, isCompact && styles.ruleSnackRowCompact]}>
        {items.map((item, index) => (
          <View
            key={`${title}-snack-${index}`}
            style={[
              styles.ruleSnackItem,
              isCompact && styles.ruleSnackItemCompact,
              item.isTarget && styles.ruleSnackTarget,
              item.isCurrent && styles.ruleSnackCurrent,
            ]}
          >
            <Animated.Image
              source={item.image}
              style={[styles.ruleSnackImage, isCompact && styles.ruleSnackImageCompact]}
            />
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
