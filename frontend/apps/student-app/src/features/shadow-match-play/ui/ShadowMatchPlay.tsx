import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { UseShadowMatchPlayResult } from '../model/useShadowMatchPlay';

const KOREAN_TEXT = {
  area: '주의력',
  title: '그림자 찾기',
  introDescription: '문제를 보고 알맞은 모양을 찾아보세요.',
  start: '시작하기',
  doneTitle: '끝났어요!',
  doneDescription: '모든 모양 문제를 다 풀어봤어요.',
  restart: '다시하기',
} as const;

export function ShadowMatchPlay({
  currentLevel,
  currentProblemNumber,
  handleOptionPress,
  isPreparingAssets,
  phase,
  restart,
  selectedOptionId,
  startGame,
  totalProblemCount,
}: UseShadowMatchPlayResult) {
  const showSideHelper = currentLevel.helperImage && currentLevel.helperImagePosition === 'side';
  const options = currentLevel.options ?? [];

  return (
    <View style={styles.container}>
      {phase === 'intro' ? (
        <View style={styles.introArea}>
          <View style={styles.introContent}>
            <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
            <Text style={styles.title}>{KOREAN_TEXT.title}</Text>
            <Text style={styles.introDescription}>{KOREAN_TEXT.introDescription}</Text>

            <View style={styles.introPreviewCard}>
              {showSideHelper ? (
                <View style={styles.introSidePreviewRow}>
                  <Image
                    cachePolicy="memory-disk"
                    contentFit="contain"
                    source={currentLevel.problemImage}
                    style={styles.introSideProblemImage}
                  />
                  <Image
                    cachePolicy="memory-disk"
                    contentFit="contain"
                    source={currentLevel.helperImage}
                    style={styles.introSideHelperImage}
                  />
                </View>
              ) : (
                <Image
                  cachePolicy="memory-disk"
                  contentFit="contain"
                  source={currentLevel.problemImage}
                  style={styles.introProblemImage}
                />
              )}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: isPreparingAssets }}
              disabled={isPreparingAssets}
              onPress={startGame}
              style={({ pressed }) => [
                styles.startButton,
                isPreparingAssets && styles.startButtonDisabled,
                pressed && !isPreparingAssets && styles.buttonPressed,
              ]}
            >
              <Text style={styles.startButtonText}>
                {isPreparingAssets ? '\uC900\uBE44 \uC911...' : KOREAN_TEXT.start}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {phase === 'playing' ? (
        <>
          <Text style={styles.progressText}>
            문제 {currentProblemNumber} / {totalProblemCount}
          </Text>
          <Text style={styles.guideText}>{currentLevel.guideText}</Text>

          <View style={styles.problemCard}>
            {showSideHelper ? (
              <View style={styles.sideBySideProblemRow}>
                <View style={styles.sideProblemPanel}>
                  <Image
                    cachePolicy="memory-disk"
                    contentFit="contain"
                    source={currentLevel.problemImage}
                    style={styles.sideProblemImage}
                  />
                </View>
                <View style={styles.sideHelperPanel}>
                  <Image
                    cachePolicy="memory-disk"
                    contentFit="contain"
                    source={currentLevel.helperImage}
                    style={styles.sideHelperImage}
                  />
                </View>
              </View>
            ) : (
              <>
                {currentLevel.helperImage ? (
                  <Image
                    cachePolicy="memory-disk"
                    contentFit="contain"
                    source={currentLevel.helperImage}
                    style={styles.helperImage}
                  />
                ) : null}
              <Image
                cachePolicy="memory-disk"
                contentFit="contain"
                source={currentLevel.problemImage}
                style={styles.problemImage}
              />
              </>
            )}
          </View>

          <View style={styles.optionRow}>
            {options.map((option) => {
              const isSelected = option.id === selectedOptionId;

              return (
                <Pressable
                  accessibilityLabel={`shadow option ${option.label}`}
                  accessibilityRole="button"
                  key={option.id}
                  onPress={() => handleOptionPress(option.id)}
                  style={({ pressed }) => [
                    styles.optionCard,
                    isSelected && styles.optionCardSelected,
                    pressed && styles.buttonPressed,
                  ]}
                >
                  <View style={styles.optionImageWrap}>
                    <Image
                      cachePolicy="memory-disk"
                      contentFit="contain"
                      source={option.image}
                      style={styles.optionImage}
                    />
                  </View>
                  <View
                    style={[styles.optionLabelPill, isSelected && styles.optionLabelPillSelected]}
                  >
                    <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                      {option.label}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      {phase === 'done' ? (
        <View style={styles.introArea}>
          <View style={styles.introContent}>
            <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
            <Text style={styles.title}>{KOREAN_TEXT.doneTitle}</Text>
            <Text style={styles.introDescription}>{KOREAN_TEXT.doneDescription}</Text>

            <Pressable
              accessibilityRole="button"
              onPress={restart}
              style={({ pressed }) => [
                styles.startButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.startButtonText}>{KOREAN_TEXT.restart}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingBottom: 28,
    paddingHorizontal: '5%',
    paddingTop: 24,
  },
  progressText: {
    color: '#8f754f',
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 10,
    textAlign: 'center',
  },
  guideText: {
    color: '#7a684d',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 18,
    textAlign: 'center',
  },
  introArea: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  introContent: {
    alignItems: 'center',
    maxWidth: 760,
    width: '100%',
  },
  areaText: {
    color: '#6b9d3e',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 8,
  },
  title: {
    color: '#242424',
    fontSize: 32,
    fontWeight: '900',
    marginBottom: 12,
    textAlign: 'center',
  },
  introDescription: {
    color: '#4d4d4d',
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 26,
    marginBottom: 24,
    maxWidth: 620,
    textAlign: 'center',
  },
  introPreviewCard: {
    alignItems: 'center',
    backgroundColor: '#fffdf8',
    borderColor: '#e4c89a',
    borderRadius: 24,
    borderWidth: 2,
    justifyContent: 'center',
    marginBottom: 26,
    minHeight: 170,
    paddingHorizontal: 24,
    paddingVertical: 20,
    width: '100%',
  },
  introProblemImage: {
    height: 120,
    maxWidth: '100%',
    width: 180,
  },
  introSidePreviewRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 18,
    justifyContent: 'center',
    width: '100%',
  },
  introSideProblemImage: {
    height: 110,
    width: 110,
  },
  introSideHelperImage: {
    height: 120,
    width: 120,
  },
  startButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 14,
    minWidth: 180,
    paddingHorizontal: 28,
    paddingVertical: 15,
  },
  startButtonDisabled: {
    opacity: 0.58,
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  problemCard: {
    alignItems: 'center',
    backgroundColor: '#fffdf8',
    borderColor: '#e4c89a',
    borderRadius: 28,
    borderWidth: 2,
    flex: 1,
    justifyContent: 'center',
    marginBottom: 18,
    minHeight: 0,
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  helperImage: {
    height: 96,
    marginBottom: 10,
    width: '50%',
  },
  sideBySideProblemRow: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 18,
    justifyContent: 'space-between',
    width: '100%',
  },
  sideHelperPanel: {
    alignItems: 'center',
    flex: 0.8,
    justifyContent: 'center',
    transform: [{ translateX: -60 }],
  },
  sideHelperImage: {
    height: '90%',
    maxHeight: 250,
    width: '100%',
  },
  sideProblemPanel: {
    alignItems: 'center',
    flex: 0.9,
    justifyContent: 'center',
    minWidth: 0,
    transform: [{ translateX: 60 }],
  },
  sideProblemImage: {
    aspectRatio: 1,
    maxHeight: 150,
    maxWidth: 150,
    transform: [{ translateX: 12 }, { translateY: 10 }],
    width: '74%',
  },
  problemImage: {
    flex: 1,
    maxHeight: 250,
    width: '100%',
  },
  optionRow: {
    flexDirection: 'row',
    gap: 12,
    minHeight: 150,
  },
  optionCard: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#eadfce',
    borderRadius: 22,
    borderWidth: 2,
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingBottom: 10,
    paddingTop: 14,
  },
  optionCardSelected: {
    backgroundColor: '#fff3d4',
    borderColor: '#d9a548',
  },
  optionImageWrap: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    width: '100%',
  },
  optionImage: {
    height: '92%',
    maxHeight: 96,
    width: '100%',
  },
  optionLabelPill: {
    alignItems: 'center',
    backgroundColor: '#f6efe4',
    borderRadius: 999,
    minWidth: 42,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  optionLabelPillSelected: {
    backgroundColor: '#e6b55b',
  },
  optionLabel: {
    color: '#8d6840',
    fontSize: 15,
    fontWeight: '800',
  },
  optionLabelSelected: {
    color: '#ffffff',
  },
  buttonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
});
