import { Image } from 'expo-image';
import { useCallback } from 'react';
import {
  ImageBackground,
  Pressable,
  Text,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import leftArrowImage from '@/assets/images/left_arrow.png';
import ravenMatricesBackgroundImage from '@/assets/images/raven/raven-matrices-background.png';
import rightArrowImage from '@/assets/images/right_arrow.png';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';
import { ImageMountGate } from '@/src/shared/ui';

import { styles } from './RavenMatricesShared.styles';
import type { RavenMatricesOption } from '../model/types';
import type { UseRavenMatricesPlayResult } from '../model/useRavenMatricesPlay';

type RavenMatricesPlayProps = UseRavenMatricesPlayResult & {
  optionPanelStyle?: StyleProp<ViewStyle>;
  showInstruction?: boolean;
  startPractice?: () => void;
};

const KOREAN_TEXT = {
  area: '', // 고노고 스타일로 영역 라벨 숨김
  description: '', // 프리뷰가 설명 역할을 하이로 상단 설명 제거
  instruction: '빈 칸에 어울리는 그림을 끌어다 놓아요.',
  start: '시작하기',
  title: '빈칸에 맞는 그림 찾기',
} as const;

export function RavenMatricesPlay({
  boardImage,
  currentProblem,
  handleOptionSelect,
  introOptionImages,
  isInteractionLocked,
  isPreparingAssets,
  isSessionComplete,
  optionPanelStyle,
  phase,
  placedChoiceId,
  showInstruction = false,
  startGame,
  startPractice,
}: RavenMatricesPlayProps) {
  const handleOptionPress = useCallback(
    (option: RavenMatricesOption) => {
      if (isInteractionLocked) {
        return;
      }

      handleOptionSelect(option);
    },
    [handleOptionSelect, isInteractionLocked],
  );

  if (isSessionComplete) {
    return <View style={styles.content} />;
  }

  if (phase === 'intro') {
    return (
      <RavenMatricesIntroSection
        boardImage={boardImage}
        isPreparingAssets={isPreparingAssets}
        onStart={startGame}
        onStartPractice={startPractice}
        optionImages={introOptionImages}
      />
    );
  }

  if (!currentProblem) {
    return null;
  }

  return (
    <ImageMountGate source={ravenMatricesBackgroundImage} style={styles.playContainer}>
      <ImageBackground
        imageStyle={styles.backgroundImage}
        resizeMode="cover"
        source={ravenMatricesBackgroundImage}
        style={styles.backgroundLayer}
      />

      <View style={styles.content}>
        <RavenMatricesBoardSection
          boardImage={currentProblem.boardImage}
          showInstruction={showInstruction}
        />
        <RavenMatricesOptionSection
          isInteractionLocked={isInteractionLocked}
          onOptionPress={handleOptionPress}
          panelStyle={optionPanelStyle}
          options={currentProblem.options}
          placedChoiceId={placedChoiceId}
        />
      </View>
    </ImageMountGate>
  );
}

type RavenMatricesIntroSectionProps = {
  boardImage: ImageSourcePropType;
  isPreparingAssets: boolean;
  onStart: () => void;
  onStartPractice?: () => void;
  optionImages: readonly ImageSourcePropType[];
};

function RavenMatricesIntroSection({
  boardImage,
  isPreparingAssets,
  onStart,
  onStartPractice,
  optionImages,
}: RavenMatricesIntroSectionProps) {
  return (
    <View style={styles.introContainer}>
      <HiddenMountedImages
        sources={[ravenMatricesBackgroundImage, boardImage, ...optionImages]}
      />
      <Text style={styles.introAreaText}>{KOREAN_TEXT.area}</Text>
      <Text style={styles.introTitle}>{KOREAN_TEXT.title}</Text>
      <Text style={styles.introDescription}>{KOREAN_TEXT.description}</Text>

      <View style={styles.introPreviewRow}>
        <View style={styles.introPreviewBoard}>
          <Image
            cachePolicy="memory-disk"
            contentFit="contain"
            source={boardImage}
            style={styles.introBoardImage}
          />
        </View>

        <View style={styles.introPreviewOptions}>
          {optionImages.map((imageSource, index) => (
            <View key={`${index}-${imageSource}`} style={styles.introPreviewOptionCard}>
              <Image
                cachePolicy="memory-disk"
                contentFit="contain"
                source={imageSource}
                style={styles.introPreviewOptionImage}
              />
            </View>
          ))}
        </View>
      </View>

      <View style={styles.introButtonRow}>
        {onStartPractice ? (
          <Pressable
            accessibilityRole="button"
            disabled={isPreparingAssets}
            onPress={onStartPractice}
            style={({ pressed }) => [
              styles.arrowButton,
              isPreparingAssets && styles.startButtonDisabled,
              pressed && !isPreparingAssets && styles.buttonPressed,
            ]}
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
          accessibilityLabel="start raven matrices game"
          accessibilityRole="button"
          accessibilityState={{ disabled: isPreparingAssets }}
          disabled={isPreparingAssets}
          onPress={onStart}
          style={({ pressed }) => [
            styles.arrowButton,
            isPreparingAssets && styles.startButtonDisabled,
            pressed && !isPreparingAssets && styles.buttonPressed,
          ]}
        >
          <Image
            contentFit="contain"
            pointerEvents="none"
            source={rightArrowImage}
            style={styles.arrowButtonImage}
          />
          <Text style={styles.arrowButtonLabel}>
            {isPreparingAssets ? '준비 중...' : KOREAN_TEXT.start}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

type RavenMatricesBoardSectionProps = {
  boardImage: ImageSourcePropType;
  showInstruction?: boolean;
};

function RavenMatricesBoardSection({
  boardImage,
  showInstruction = false,
}: RavenMatricesBoardSectionProps) {
  return (
    <View style={styles.leftPanel}>
      {showInstruction ? (
        <View style={styles.titleBlock}>
          <Text style={styles.title}>{KOREAN_TEXT.instruction}</Text>
        </View>
      ) : (
        <View style={styles.practiceTitleSpacer} />
      )}

      <View style={styles.boardCard}>
        <View style={styles.boardImageFrame}>
          <Image
            cachePolicy="memory-disk"
            contentFit="contain"
            source={boardImage}
            style={styles.boardImage}
          />
        </View>
      </View>
    </View>
  );
}

type RavenMatricesOptionSectionProps = {
  isInteractionLocked: boolean;
  onOptionPress: (option: RavenMatricesOption) => void;
  options: readonly RavenMatricesOption[];
  panelStyle?: StyleProp<ViewStyle>;
  placedChoiceId: number | null;
};

function RavenMatricesOptionSection({
  isInteractionLocked,
  onOptionPress,
  options,
  panelStyle,
  placedChoiceId,
}: RavenMatricesOptionSectionProps) {
  return (
    <View style={[styles.rightPanel, panelStyle]}>
      <View style={styles.optionGrid}>
        {options.map((option) => (
          <RavenMatricesOptionCard
            isDisabled={isInteractionLocked}
            isPlaced={option.choiceId === placedChoiceId}
            key={option.choiceId}
            onPress={onOptionPress}
            option={option}
          />
        ))}
      </View>
    </View>
  );
}

type RavenMatricesOptionCardProps = {
  isDisabled: boolean;
  isPlaced: boolean;
  onPress: (option: RavenMatricesOption) => void;
  option: RavenMatricesOption;
};

function RavenMatricesOptionCard({
  isDisabled,
  isPlaced,
  onPress,
  option,
}: RavenMatricesOptionCardProps) {
  return (
    <Pressable
      accessibilityLabel={`option ${option.optionIndex}`}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, selected: isPlaced }}
      disabled={isDisabled}
      onPress={() => onPress(option)}
      style={({ pressed }) => [
        styles.optionCard,
        isPlaced && styles.optionCardPlaced,
        isDisabled && !isPlaced && styles.optionCardLocked,
        pressed && !isDisabled && styles.optionCardDragging,
      ]}
    >
      <View style={[styles.optionBadge, isPlaced && styles.optionBadgePlaced]}>
        <Text style={[styles.optionBadgeText, isPlaced && styles.optionBadgeTextPlaced]}>
          {option.optionIndex}
        </Text>
      </View>
      <Image
        cachePolicy="memory-disk"
        contentFit="contain"
        source={option.image}
        style={[
          styles.optionImage,
          isPlaced && styles.optionImagePlaced,
          {
            transform: [{ scale: option.optionDisplay.optionScale }],
          },
        ]}
      />
    </Pressable>
  );
}
