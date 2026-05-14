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

import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import leftArrowImage from '@/assets/images/left_arrow.png';
import puzzleMatchBackgroundImage from '@/assets/images/puzzle/puzzle-match-background.png';
import rightArrowImage from '@/assets/images/right_arrow.png';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';
import { ImageMountGate } from '@/src/shared/ui';

import { styles } from './PuzzleMatchShared.styles';
import type { PuzzleMatchOption } from '../model/types';
import type { UsePuzzleMatchPlayResult } from '../model/usePuzzleMatchPlay';

type PuzzleMatchPlayProps = UsePuzzleMatchPlayResult & {
  optionPanelStyle?: StyleProp<ViewStyle>;
  showInstruction?: boolean;
  startPractice?: () => void;
};

const KOREAN_TEXT = {
  area: '', // 고노고 스타일 인트로에서는 영역 라벨을 노출하지 않습니다.
  description: '', // 예시 블록이 설명 역할을 하므로 상단 설명은 비워둡니다.
  dragHint: '알맞은 조각을 빈칸으로 끌어다 놓아요.',
  guideTarget: '빈칸',
  instruction: '빈칸에 알맞은 조각을 찾아요.',
  start: '시작하기',
  title: '빈칸에 맞는 조각 찾기',
} as const;

export function PuzzleMatchPlay({
  boardImage,
  currentProblem,
  handleOptionSelect,
  introOptionImages,
  isInteractionLocked,
  isPreparingAssets,
  isSessionComplete,
  optionPanelStyle,
  phase,
  selectedChoiceId,
  showInstruction = false,
  startGame,
  startPractice,
}: PuzzleMatchPlayProps) {
  const handleOptionPress = useCallback(
    (option: PuzzleMatchOption) => {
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
      <PuzzleMatchIntroSection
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
    <ImageMountGate source={puzzleMatchBackgroundImage} style={styles.playContainer}>
      <ImageBackground
        imageStyle={styles.backgroundImage}
        resizeMode="cover"
        source={puzzleMatchBackgroundImage}
        style={styles.backgroundLayer}
      />

      <View style={styles.content}>
        <PuzzleMatchBoardSection
          boardImage={currentProblem.boardImage}
          showInstruction={showInstruction}
        />
        <PuzzleMatchOptionSection
          isInteractionLocked={isInteractionLocked}
          onOptionPress={handleOptionPress}
          panelStyle={optionPanelStyle}
          options={currentProblem.options}
          selectedChoiceId={selectedChoiceId}
        />
      </View>
    </ImageMountGate>
  );
}

type PuzzleMatchIntroSectionProps = {
  boardImage: ImageSourcePropType;
  isPreparingAssets: boolean;
  onStart: () => void;
  onStartPractice?: () => void;
  optionImages: readonly ImageSourcePropType[];
};

function PuzzleMatchIntroSection({
  boardImage,
  isPreparingAssets,
  onStart,
  onStartPractice,
  optionImages,
}: PuzzleMatchIntroSectionProps) {
  return (
    <View style={styles.introContainer}>
      <HiddenMountedImages
        sources={[puzzleMatchBackgroundImage, boardImage, ...optionImages]}
      />
      <Text style={styles.introAreaText}>{KOREAN_TEXT.area}</Text>
      <Text style={styles.introTitle}>{KOREAN_TEXT.title}</Text>
      <Text style={styles.introDescription}>{KOREAN_TEXT.description}</Text>

      <PuzzleMatchMiniGuide boardImage={boardImage} optionImage={optionImages[0] ?? boardImage} />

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
          accessibilityLabel="start puzzle match game"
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

type PuzzleMatchMiniGuideProps = {
  boardImage: ImageSourcePropType;
  optionImage: ImageSourcePropType;
};

function PuzzleMatchMiniGuide({ boardImage, optionImage }: PuzzleMatchMiniGuideProps) {
  return (
    <View style={styles.guideWrap}>
      <Image
        contentFit="cover"
        pointerEvents="none"
        source={introIvoryPaperTextureImage}
        style={styles.guideWrapBackground}
      />
      <View style={styles.guideStep}>
        <View style={styles.guideBoardThumb}>
          <Image
            cachePolicy="memory-disk"
            contentFit="contain"
            source={boardImage}
            style={styles.guideImage}
          />
          <View pointerEvents="none" style={styles.guideBlankSpot}>
            <Text style={styles.guideBlankText}>{KOREAN_TEXT.guideTarget}</Text>
          </View>
        </View>
      </View>

      <View style={styles.guideConnector}>
        <View style={styles.guideConnectorLine} />
        <Text style={styles.guideConnectorText}>{'>'}</Text>
      </View>

      <View style={styles.guideStep}>
        <View style={styles.guideDragStage}>
          <View style={styles.guidePieceThumb}>
            <Image
              cachePolicy="memory-disk"
              contentFit="contain"
              source={optionImage}
              style={styles.guideImage}
            />
          </View>
        </View>
      </View>

      <View style={styles.guideConnector}>
        <View style={styles.guideConnectorLine} />
        <Text style={styles.guideConnectorText}>{'>'}</Text>
      </View>

      <View style={styles.guideStep}>
        <View style={styles.guideDropStage}>
          <View style={styles.guideDropTarget}>
            <Text style={styles.guideDropText}>{KOREAN_TEXT.guideTarget}</Text>
          </View>
          <View style={styles.guidePieceThumbSmall}>
            <Image
              cachePolicy="memory-disk"
              contentFit="contain"
              source={optionImage}
              style={styles.guideImage}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

type PuzzleMatchBoardSectionProps = {
  boardImage: ImageSourcePropType;
  showInstruction?: boolean;
};

function PuzzleMatchBoardSection({
  boardImage,
  showInstruction = false,
}: PuzzleMatchBoardSectionProps) {
  return (
    <View style={styles.leftPanel}>
      {showInstruction ? (
        <View style={styles.titleBlock}>
          <Text style={styles.title}>{KOREAN_TEXT.instruction}</Text>
        </View>
      ) : null}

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

type PuzzleMatchOptionSectionProps = {
  isInteractionLocked: boolean;
  onOptionPress: (option: PuzzleMatchOption) => void;
  options: readonly PuzzleMatchOption[];
  panelStyle?: StyleProp<ViewStyle>;
  selectedChoiceId: number | null;
};

function PuzzleMatchOptionSection({
  isInteractionLocked,
  onOptionPress,
  options,
  panelStyle,
  selectedChoiceId,
}: PuzzleMatchOptionSectionProps) {
  return (
    <View style={[styles.rightPanel, panelStyle]}>
      <View style={styles.optionGrid}>
        {options.map((option) => (
          <PuzzleMatchOptionCard
            isDisabled={isInteractionLocked}
            isSelected={option.choiceId === selectedChoiceId}
            key={option.choiceId}
            onPress={onOptionPress}
            option={option}
          />
        ))}
      </View>
    </View>
  );
}

type PuzzleMatchOptionCardProps = {
  isDisabled: boolean;
  isSelected: boolean;
  onPress: (option: PuzzleMatchOption) => void;
  option: PuzzleMatchOption;
};

function PuzzleMatchOptionCard({
  isDisabled,
  isSelected,
  onPress,
  option,
}: PuzzleMatchOptionCardProps) {
  return (
    <Pressable
      accessibilityLabel={`option ${option.optionIndex}`}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, selected: isSelected }}
      disabled={isDisabled}
      onPress={() => onPress(option)}
      style={({ pressed }) => [
        styles.optionCard,
        isSelected && styles.optionCardSelected,
        isDisabled && !isSelected && styles.optionCardLocked,
        pressed && !isDisabled && styles.optionCardDragging,
      ]}
    >
      <View style={[styles.optionBadge, isSelected && styles.optionBadgeSelected]}>
        <Text style={[styles.optionBadgeText, isSelected && styles.optionBadgeTextSelected]}>
          {option.optionIndex}
        </Text>
      </View>
      <Image
        cachePolicy="memory-disk"
        contentFit="contain"
        source={option.image}
        style={[
          styles.optionImage,
          isSelected && styles.optionImageSelected,
          { transform: [{ scale: option.optionScale }] },
        ]}
      />
    </Pressable>
  );
}


