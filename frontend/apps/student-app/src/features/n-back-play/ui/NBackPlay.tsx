import { Image } from 'expo-image';
import { useMemo } from 'react';
import {
  Animated,
  Pressable,
  Text,
  View,
} from 'react-native';

import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import leftArrowImage from '@/assets/images/left_arrow.png';
import okImage from '@/assets/images/mainpage/ok.png';
import rightArrowImage from '@/assets/images/right_arrow.png';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';
import { ImageMountGate } from '@/src/shared/ui';

import { styles } from './NBackPlay.styles';
import type { UseNBackPlayResult } from '../model/useNBackPlay';

type NBackPlayProps = UseNBackPlayResult & {
  startPractice?: () => void;
};

const KOREAN_TEXT = {
  description: '바로 전 간식과 같으면 눌러요. 다르면 기다려요.',
  currentSnackLabel: '지금',
  previousSnackLabel: '1칸 전',
  oneBackTitle: '1-BACK',
  twoBackTitle: '2-BACK',
  twoBackDescription: '2칸 전 간식과 같으면 눌러요',
  twoStepsBackLabel: '2칸 전',
  oneStepBackLabel: '1칸 전',
  oneBackDescription: '1칸 전 간식과 같으면 눌러요',
  instructionFallback: '번 전 간식과 같으면 클릭!',
  start: '시작하기',
  tapHint: '같으면 탭하기',
  title: '간식 맞추기',
} as const;

function getBackLevelInstruction(backLevel: number) {
  if (backLevel === 1) {
    return null;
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
  hasSubmittedResponse,
  introBackLevel,
  introSnackImages,
  phase,
  recordResponse,
  snackScale,
  startGame,
  startPractice,
}: NBackPlayProps) {
  const instructionText = getBackLevelInstruction(currentBackLevel);
  const shouldShowBackLevelGuide = currentBackLevel !== 1;

  if (phase === 'finished') {
    return <View style={styles.playAreaContent} />;
  }

  if (phase === 'intro') {
    return (
      <View style={styles.simpleIntroScreen}>
        <HiddenMountedImages sources={[backgroundImage, ...introSnackImages]} />
        <NBackIntroSection
          introBackLevel={introBackLevel}
          introSnackImages={introSnackImages}
          onPractice={startPractice}
          onStart={startGame}
        />
      </View>
    );
  }

  return (
    <View style={styles.playAreaContent}>
      <View style={styles.overlay}>
        {shouldShowBackLevelGuide ? (
          <View style={styles.instructionWrap}>
            <Text style={styles.backLevelText}>{currentBackLevel}-BACK</Text>
            {instructionText ? (
              <Animated.Text style={styles.instructionText}>
                {instructionText}
              </Animated.Text>
            ) : null}
          </View>
        ) : null}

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
    </View>
  );
}

type NBackIntroSectionProps = {
  introBackLevel: UseNBackPlayResult['introBackLevel'];
  introSnackImages: UseNBackPlayResult['introSnackImages'];
  onPractice?: () => void;
  onStart: () => void;
};

function NBackIntroSection({
  introBackLevel,
  introSnackImages,
  onPractice,
  onStart,
}: NBackIntroSectionProps) {
  const hasPractice = Boolean(onPractice);
  const ruleCard = useMemo(
    () => getIntroRuleCard(introBackLevel, introSnackImages),
    [introBackLevel, introSnackImages],
  );
  const introImageSources = useMemo(
    () => [
      introIvoryPaperTextureImage,
      rightArrowImage,
      ...(hasPractice ? [leftArrowImage] : []),
      ...(ruleCard.items.some((item) => item.isCurrent) ? [okImage] : []),
      ...ruleCard.items.map((item) => item.image),
    ],
    [hasPractice, ruleCard.items],
  );

  return (
    <ImageMountGate sources={introImageSources} style={styles.introMountGate}>
      <View style={styles.introContainer}>
        <Text style={styles.introTitle}>{KOREAN_TEXT.title}</Text>
        <Text style={styles.introDescription}>{KOREAN_TEXT.description}</Text>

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
                cachePolicy="memory-disk"
                contentFit="contain"
                pointerEvents="none"
                priority="high"
                source={leftArrowImage}
                style={styles.arrowButtonImage}
                transition={0}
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
              cachePolicy="memory-disk"
              contentFit="contain"
              pointerEvents="none"
              priority="high"
              source={rightArrowImage}
              style={styles.arrowButtonImage}
              transition={0}
            />
            <Text style={styles.arrowButtonLabel}>{KOREAN_TEXT.start}</Text>
          </Pressable>
        </View>
      </View>
    </ImageMountGate>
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
      <Image
        cachePolicy="memory-disk"
        contentFit="cover"
        pointerEvents="none"
        priority="high"
        source={introIvoryPaperTextureImage}
        style={styles.ruleCardBackground}
        transition={0}
      />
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
            <View
              style={[
                styles.ruleSnackImageWrap,
                isCompact && styles.ruleSnackImageWrapCompact,
              ]}
            >
              <Image
                cachePolicy="memory-disk"
                contentFit="contain"
                pointerEvents="none"
                priority="high"
                source={item.image}
                style={[styles.ruleSnackImage, isCompact && styles.ruleSnackImageCompact]}
                transition={0}
              />
              {item.isCurrent ? (
                <Image
                  cachePolicy="memory-disk"
                  contentFit="contain"
                  pointerEvents="none"
                  priority="high"
                  source={okImage}
                  style={[styles.ruleSnackOkMark, isCompact && styles.ruleSnackOkMarkCompact]}
                  transition={0}
                />
              ) : null}
            </View>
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
