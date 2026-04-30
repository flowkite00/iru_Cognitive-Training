import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type {
  ShadowIntroGuideItem,
  UseShadowMatchPlayResult,
} from '../model/useShadowMatchPlay';

const KOREAN_TEXT = {
  area: '주의력',
  title: '패턴 찾기',
  introDescription: '그림의 모양과 규칙을 잘 보고, 보기에서 알맞은 답을 찾아보세요.',
  start: '시작하기',
} as const;

export function ShadowMatchPlay({
  currentLevel,
  handleOptionPress,
  introGuideItems,
  isPreparingAssets,
  phase,
  selectedOptionId,
  startGame,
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

            <View style={styles.introGuideGrid}>
              {introGuideItems.map((item) => (
                <ShadowIntroGuideCard item={item} key={item.type} />
              ))}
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
    </View>
  );
}

type ShadowIntroGuideCardProps = {
  item: ShadowIntroGuideItem;
};

function ShadowIntroGuideCard({ item }: ShadowIntroGuideCardProps) {
  const answerOption = item.level.options.find((option) => option.isAnswer);

  return (
    <View style={styles.introGuideCard}>
      <Text style={styles.introGuideTitle}>{item.title}</Text>
      <View style={styles.introGuideImageStage}>
        {item.type === 'rotate' && item.level.helperImage ? (
          <View style={styles.introRotateRow}>
            <Image
              cachePolicy="memory-disk"
              contentFit="contain"
              source={item.level.problemImage}
              style={styles.introRotateProblemImage}
            />
            <Text style={styles.introArrowText}>{'>'}</Text>
            <Image
              cachePolicy="memory-disk"
              contentFit="contain"
              source={item.level.helperImage}
              style={styles.introRotateHelperImage}
            />
          </View>
        ) : (
          <Image
            cachePolicy="memory-disk"
            contentFit="contain"
            source={item.level.problemImage}
            style={styles.introGuideProblemImage}
          />
        )}
      </View>
      <View style={styles.introGuideAnswerRow}>
        <View style={styles.introGuideAnswerChip}>
          {answerOption ? (
            <Image
              cachePolicy="memory-disk"
              contentFit="contain"
              source={answerOption.image}
              style={styles.introGuideAnswerImage}
            />
          ) : null}
        </View>
        <Text style={styles.introGuidePickText}>보기에서 골라요</Text>
      </View>
      <Text style={styles.introGuideDescription}>{item.description}</Text>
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
  guideText: {
    color: '#7a684d',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 16,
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
    maxWidth: 980,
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
    marginBottom: 18,
    maxWidth: 620,
    textAlign: 'center',
  },
  introArrowText: {
    color: '#8f754f',
    fontSize: 22,
    fontWeight: '900',
    lineHeight: 24,
  },
  introGuideAnswerChip: {
    alignItems: 'center',
    backgroundColor: '#fffaf0',
    borderColor: '#e5d6bd',
    borderRadius: 14,
    borderWidth: 2,
    height: 50,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 58,
  },
  introGuideAnswerImage: {
    height: '86%',
    width: '86%',
  },
  introGuideAnswerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    marginBottom: 8,
  },
  introGuideCard: {
    alignItems: 'center',
    backgroundColor: '#fffdf8',
    borderColor: '#e4c89a',
    borderRadius: 20,
    borderWidth: 2,
    flex: 1,
    justifyContent: 'flex-start',
    minHeight: 250,
    minWidth: 0,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  introGuideDescription: {
    color: '#6b5b45',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
    minHeight: 36,
    textAlign: 'center',
  },
  introGuideGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 22,
    width: '100%',
  },
  introGuideImageStage: {
    alignItems: 'center',
    height: 104,
    justifyContent: 'center',
    marginBottom: 10,
    width: '100%',
  },
  introGuidePickText: {
    color: '#8f754f',
    fontSize: 12,
    fontWeight: '900',
  },
  introGuideProblemImage: {
    height: '100%',
    width: '100%',
  },
  introGuideTitle: {
    color: '#242424',
    fontSize: 17,
    fontWeight: '900',
    lineHeight: 23,
    marginBottom: 10,
    textAlign: 'center',
  },
  introRotateHelperImage: {
    height: 82,
    width: 82,
  },
  introRotateProblemImage: {
    height: 78,
    width: 78,
  },
  introRotateRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    width: '100%',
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
