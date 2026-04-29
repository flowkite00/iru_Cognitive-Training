import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import type { RavenMatricesOption } from '../model/types';
import type { UseRavenMatricesPlayResult } from '../model/useRavenMatricesPlay';

const TILE_SIZE = 116;
const TILE_GAP = 10;
const BOARD_FRAME_SIZE = TILE_SIZE * 3 + TILE_GAP * 2 + 36;
const OPTION_TILE_SIZE = Math.floor((BOARD_FRAME_SIZE - TILE_GAP) / 2);
const OPTION_FRAME_WIDTH = OPTION_TILE_SIZE * 2 + TILE_GAP;

const KOREAN_TEXT = {
  area: '\uBB38\uC81C \uD574\uACB0',
  description:
    '\uADF8\uB9BC\uC758 \uBE44\uC5B4 \uC788\uB294 \uBD80\uBD84\uC5D0 \uB9DE\uB294 \uC120\uD0DD\uC9C0\uB97C \uACE8\uB77C\uC8FC\uC138\uC694.',
  instruction: '\uBE48 \uCE78\uC5D0 \uC5B4\uC6B8\uB9AC\uB294 \uADF8\uB9BC\uC744 \uACE8\uB77C\uC8FC\uC138\uC694.',
  start: '\uC2DC\uC791\uD558\uAE30',
  title: 'RAVEN MATRICES',
} as const;

export function RavenMatricesPlay({
  boardImage,
  currentProblem,
  handleOptionSelect,
  introOptionImages,
  isInteractionLocked,
  phase,
  placedChoiceId,
  startGame,
}: UseRavenMatricesPlayResult) {
  if (phase === 'intro') {
    return (
      <RavenMatricesIntroSection
        boardImage={boardImage}
        onStart={startGame}
        optionImages={introOptionImages}
      />
    );
  }

  if (!currentProblem) {
    return null;
  }

  return (
    <View style={styles.content}>
      <RavenMatricesBoardSection boardImage={currentProblem.boardImage} />
      <RavenMatricesOptionSection
        isInteractionLocked={isInteractionLocked}
        onOptionSelect={handleOptionSelect}
        options={currentProblem.options}
        placedChoiceId={placedChoiceId}
      />
    </View>
  );
}

type RavenMatricesIntroSectionProps = {
  boardImage: ImageSourcePropType;
  onStart: () => void;
  optionImages: readonly ImageSourcePropType[];
};

function RavenMatricesIntroSection({
  boardImage,
  onStart,
  optionImages,
}: RavenMatricesIntroSectionProps) {
  return (
    <View style={styles.introContainer}>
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

      <Pressable
        accessibilityLabel="start raven matrices game"
        accessibilityRole="button"
        onPress={onStart}
        style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
      >
        <Text style={styles.startButtonText}>{KOREAN_TEXT.start}</Text>
      </Pressable>
    </View>
  );
}

type RavenMatricesBoardSectionProps = {
  boardImage: ImageSourcePropType;
};

function RavenMatricesBoardSection({ boardImage }: RavenMatricesBoardSectionProps) {
  return (
    <View style={styles.leftPanel}>
      <View style={styles.titleBlock}>
        <Text style={styles.title}>{KOREAN_TEXT.instruction}</Text>
      </View>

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
  onOptionSelect: (option: RavenMatricesOption) => void;
  options: readonly RavenMatricesOption[];
  placedChoiceId: number | null;
};

function RavenMatricesOptionSection({
  isInteractionLocked,
  onOptionSelect,
  options,
  placedChoiceId,
}: RavenMatricesOptionSectionProps) {
  return (
    <View style={styles.rightPanel}>
      <View style={styles.optionGrid}>
        {options.map((option) => (
          <RavenMatricesOptionCard
            isDisabled={isInteractionLocked}
            isPlaced={option.choiceId === placedChoiceId}
            key={option.choiceId}
            onPress={() => onOptionSelect(option)}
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
  onPress: () => void;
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
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.optionCard,
        isPlaced && styles.optionCardPlaced,
        isDisabled && !isPlaced && styles.optionCardLocked,
        pressed && styles.optionCardPressed,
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

const styles = StyleSheet.create({
  boardCard: {
    alignSelf: 'flex-start',
    backgroundColor: '#fffef8',
    borderColor: '#2b2b29',
    borderRadius: 26,
    borderWidth: 2,
    height: BOARD_FRAME_SIZE,
    justifyContent: 'center',
    marginLeft: 40,
    overflow: 'hidden',
    padding: 18,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    width: BOARD_FRAME_SIZE,
  },
  boardImage: {
    height: '100%',
    width: '100%',
  },
  boardImageFrame: {
    flex: 1,
    position: 'relative',
  },
  buttonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
  content: {
    alignItems: 'flex-start',
    columnGap: 18,
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 20,
    paddingHorizontal: 32,
    paddingTop: 16,
  },
  introAreaText: {
    color: '#8a7f53',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 10,
  },
  introBoardImage: {
    height: '100%',
    width: '100%',
  },
  introContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 48,
    paddingVertical: 28,
  },
  introDescription: {
    color: '#4d4d4d',
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 28,
    marginBottom: 26,
    maxWidth: 700,
    textAlign: 'center',
  },
  introPreviewBoard: {
    backgroundColor: '#fffef8',
    borderColor: '#2b2b29',
    borderRadius: 22,
    borderWidth: 2,
    height: 220,
    overflow: 'hidden',
    padding: 12,
    width: 220,
  },
  introPreviewOptionCard: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#2f2c24',
    borderRadius: 20,
    borderWidth: 2,
    height: 128,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 128,
  },
  introPreviewOptionImage: {
    height: '100%',
    width: '100%',
  },
  introPreviewOptions: {
    flexDirection: 'row',
    gap: 18,
  },
  introPreviewRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 28,
    marginBottom: 30,
  },
  introTitle: {
    color: '#1d1d1b',
    fontSize: 34,
    fontWeight: '900',
    marginBottom: 14,
    textAlign: 'center',
  },
  leftPanel: {
    gap: 16,
    width: BOARD_FRAME_SIZE,
  },
  optionBadge: {
    alignItems: 'center',
    backgroundColor: '#f2eddc',
    borderRadius: 999,
    height: 28,
    justifyContent: 'center',
    left: 12,
    position: 'absolute',
    top: 12,
    width: 28,
    zIndex: 1,
  },
  optionBadgePlaced: {
    backgroundColor: '#ffe98f',
  },
  optionBadgeText: {
    color: '#2f2c24',
    fontSize: 14,
    fontWeight: '800',
  },
  optionBadgeTextPlaced: {
    color: '#2f2c24',
  },
  optionCard: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#2f2c24',
    borderRadius: 22,
    borderWidth: 2,
    height: OPTION_TILE_SIZE,
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
    width: OPTION_TILE_SIZE,
  },
  optionCardLocked: {
    opacity: 0.35,
  },
  optionCardPlaced: {
    backgroundColor: '#2f2c24',
    borderColor: '#f4de7f',
    borderWidth: 5,
    shadowColor: '#2f2c24',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    transform: [{ scale: 1.03 }],
  },
  optionCardPressed: {
    transform: [{ scale: 0.98 }],
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TILE_GAP,
    width: OPTION_FRAME_WIDTH,
  },
  optionImage: {
    height: '100%',
    position: 'absolute',
    width: '100%',
  },
  optionImagePlaced: {
    opacity: 0.98,
  },
  rightPanel: {
    alignSelf: 'flex-start',
    marginTop: 52,
    transform: [{ translateX: -30 }],
    width: OPTION_FRAME_WIDTH,
  },
  startButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 16,
    minWidth: 200,
    paddingHorizontal: 28,
    paddingVertical: 16,
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  title: {
    color: '#1d1d1b',
    fontSize: 24,
    fontWeight: '800',
  },
  titleBlock: {
    gap: 4,
    paddingLeft: 40,
  },
});
