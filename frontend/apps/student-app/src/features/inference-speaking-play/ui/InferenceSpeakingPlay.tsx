import { Image } from 'expo-image';
import { ImageBackground, Pressable, Text, View } from 'react-native';

import inferenceSoupImage from '@/assets/images/inference-speaking/I1-12-careful-hot-soup-Photoroom.png';
import inferenceSpeakingBackgroundImage from '@/assets/images/inference-speaking/inference-speaking-background.png';
import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import leftArrowImage from '@/assets/images/left_arrow.png';
import rightArrowImage from '@/assets/images/right_arrow.png';
import { styles } from '@/src/features/vocabulary-context-play/ui/VocabularyContextPlay.styles';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';
import { keepKoreanWordsTogether } from '@/src/shared/text/koreanLineBreak';
import { ImageMountGate } from '@/src/shared/ui';

import type { UseInferenceSpeakingPlayResult } from '../model/useInferenceSpeakingPlay';

type InferenceSpeakingPlayProps = UseInferenceSpeakingPlayResult & {
  startPractice?: () => void;
};

const KOREAN_TEXT = {
  title: '추론해서 말하기',
  intro: '', // 블럭이 내용을 설명하므로 상단 설명 텍스트 제거
  practice: '연습문제',
  start: '시작하기',
  sttGuide: '방금 고른 답을 소리 내어 말해보세요.',
  sttPrompt: '마이크에 대고 말해보세요.',
  sttTime: '말하기 시간',
  skipStt: '말하기 끝내기',
} as const;

export function InferenceSpeakingPlay({
  currentQuestion,
  finishSttStep,
  isQuestionReady,
  phase,
  selectOption,
  startGame,
  startPractice,
  sttSecondsLeft,
  sttText,
}: InferenceSpeakingPlayProps) {
  if (phase === 'intro') {
    return (
      <View style={styles.container}>
        <HiddenMountedImages
          sources={[
            inferenceSpeakingBackgroundImage,
            ...(currentQuestion?.contextImage ? [currentQuestion.contextImage] : []),
          ]}
        />
        <View style={styles.centerContent}>
          <Text style={styles.title}>{KOREAN_TEXT.title}</Text>
          <Text style={styles.description}>{keepKoreanWordsTogether(KOREAN_TEXT.intro)}</Text>
          <View style={styles.introAssetRow}>
            <View style={styles.introAssetBlock}>
              <Image
                contentFit="cover"
                pointerEvents="none"
                source={introIvoryPaperTextureImage}
                style={styles.introAssetBlockBackground}
              />
              <Image
                contentFit="contain"
                pointerEvents="none"
                source={inferenceSoupImage}
                style={[styles.introAssetImage, { bottom: 6, height: 290, left: -18, width: 405 }]}
              />
              <View style={[styles.introMeaningPanel, { top: 35 }]}>
                <Text style={[styles.introMeaningTitle, { marginBottom: 20, fontSize: 24 }]}>
                  아이는 어떻게 해야 할까?
                </Text>
                <View style={[styles.introMeaningOption, styles.introMeaningOptionMint]}>
                  <Text style={styles.introMeaningOptionText}>1. 천천히 먹어요</Text>
                </View>
                <View style={[styles.introMeaningOption, styles.introMeaningOptionPink]}>
                  <Text style={styles.introMeaningOptionText}>2. 빨리 먹어요</Text>
                </View>
                <View style={[styles.introMeaningOption, styles.introMeaningOptionPink]}>
                  <Text style={styles.introMeaningOptionText}>3. 장난쳐요</Text>
                </View>
              </View>
            </View>
          </View>
          <View style={styles.introButtonRow}>
            {startPractice ? (
              <Pressable
                onPress={startPractice}
                style={({ pressed }) => [styles.arrowButton, pressed && styles.pressed]}
              >
                <Image
                  contentFit="contain"
                  pointerEvents="none"
                  source={leftArrowImage}
                  style={styles.arrowButtonImage}
                />
                <Text style={styles.arrowButtonLabel}>{KOREAN_TEXT.practice}</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={startGame}
              style={({ pressed }) => [styles.arrowButton, pressed && styles.pressed]}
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
      </View>
    );
  }

  return (
    <ImageMountGate source={inferenceSpeakingBackgroundImage} style={styles.container}>
      <ImageBackground
        imageStyle={styles.backgroundImage}
        resizeMode="cover"
        source={inferenceSpeakingBackgroundImage}
        style={styles.container}
      >
      {phase === 'question' && currentQuestion ? (
        <View style={styles.questionContent}>
          {currentQuestion.contextImage ? (
            <>
              <View style={styles.promptCard}>
                <Text style={styles.question}>
                  {keepKoreanWordsTogether(currentQuestion.question)}
                </Text>
              </View>

              <View style={styles.practiceBoard}>
                <View style={styles.practiceScenePanel}>
                  <Image
                    cachePolicy="memory-disk"
                    contentFit="contain"
                    source={currentQuestion.contextImage}
                    style={styles.practiceImage}
                  />
                </View>

                <View style={styles.practiceOptionColumn}>
                  {currentQuestion.options.map((option, index) => (
                    <Pressable
                      disabled={!isQuestionReady}
                      key={option.id}
                      onPress={() => selectOption(option.id)}
                      style={({ pressed }) => [
                        styles.optionButton,
                        styles.practiceOptionButton,
                        !isQuestionReady && styles.optionButtonDisabled,
                        pressed && isQuestionReady && styles.pressed,
                      ]}
                    >
                      <Text style={styles.optionText}>
                        {index + 1}. {keepKoreanWordsTogether(option.text)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </>
          ) : (
            <View style={styles.promptCard}>
              <Text style={styles.question}>
                {keepKoreanWordsTogether(currentQuestion.question)}
              </Text>
            </View>
          )}

          {currentQuestion.contextImage ? null : (
            <View style={styles.optionGrid}>
              {currentQuestion.options.map((option) => (
                <Pressable
                  disabled={!isQuestionReady}
                  key={option.id}
                  onPress={() => selectOption(option.id)}
                  style={({ pressed }) => [
                    styles.optionButton,
                    !isQuestionReady && styles.optionButtonDisabled,
                    pressed && isQuestionReady && styles.pressed,
                  ]}
                >
                  <Text style={styles.optionText}>{keepKoreanWordsTogether(option.text)}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      ) : null}

      {phase === 'stt' ? (
        <View style={styles.centerContent}>
          <View style={styles.sttCard}>
            <Text style={styles.sttPrompt}>{KOREAN_TEXT.sttPrompt}</Text>
            <Text style={styles.sttGuide}>{keepKoreanWordsTogether(KOREAN_TEXT.sttGuide)}</Text>
            <View style={styles.sttStatusBox}>
              <View style={styles.sttTimerBadge}>
                <Text style={styles.sttTimer}>
                  {KOREAN_TEXT.sttTime} {sttSecondsLeft}초
                </Text>
              </View>
              <Text style={styles.sttText}>{keepKoreanWordsTogether(sttText)}</Text>
            </View>
          </View>

          <Pressable
            onPress={finishSttStep}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.primaryButtonText}>{KOREAN_TEXT.skipStt}</Text>
          </Pressable>
        </View>
      ) : null}
      </ImageBackground>
    </ImageMountGate>
  );
}
