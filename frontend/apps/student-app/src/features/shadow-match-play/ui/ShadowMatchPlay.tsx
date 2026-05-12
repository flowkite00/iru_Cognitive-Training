import { Image } from 'expo-image';
import { ImageBackground, Pressable, Text, View } from 'react-native';

import shadowMatchBackgroundImage from '@/assets/images/shadow/shadow-match-background-ticket-office.png';

import { styles } from './ShadowMatchShared.styles';
import type {
  ShadowIntroGuideItem,
  UseShadowMatchPlayResult,
} from '../model/useShadowMatchPlay';

type ShadowMatchPlayProps = UseShadowMatchPlayResult & {
  startPractice?: () => void;
};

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
  startPractice,
}: ShadowMatchPlayProps) {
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

            <View style={styles.introButtonRow}>
              {startPractice ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={isPreparingAssets}
                  onPress={startPractice}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    isPreparingAssets && styles.startButtonDisabled,
                    pressed && !isPreparingAssets && styles.buttonPressed,
                  ]}
                >
                  <Text style={styles.secondaryButtonText}>연습문제</Text>
                </Pressable>
              ) : null}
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
                  {isPreparingAssets ? '준비 중...' : KOREAN_TEXT.start}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {phase === 'playing' ? (
        <View style={styles.playContainer}>
          <ImageBackground
            imageStyle={styles.backgroundImage}
            resizeMode="cover"
            source={shadowMatchBackgroundImage}
            style={styles.backgroundLayer}
          />

          <View style={styles.content}>
            <View style={styles.leftPanel}>
              <View style={styles.practiceTitleSpacer} />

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
            </View>

            <View style={styles.rightPanel}>
              <View style={styles.optionGrid}>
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
                      <View style={[styles.optionBadge, isSelected && styles.optionBadgeSelected]}>
                        <Text
                          style={[
                            styles.optionBadgeText,
                            isSelected && styles.optionBadgeTextSelected,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </View>
                      <Image
                        cachePolicy="memory-disk"
                        contentFit="contain"
                        source={option.image}
                        style={styles.optionImage}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </View>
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
