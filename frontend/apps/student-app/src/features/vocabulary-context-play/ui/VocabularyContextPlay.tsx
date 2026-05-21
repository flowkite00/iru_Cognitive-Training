import { Image } from 'expo-image';
import { Pressable, Text, View } from 'react-native';

import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import leftArrowImage from '@/assets/images/left_arrow.png';
import rightArrowImage from '@/assets/images/right_arrow.png';
import vocabularyIntroCookiesImage from '@/assets/images/vocabulary-context/V1-03-rabbit-panda-share-cookies.png';
import vocabularyContextBackgroundImage from '@/assets/images/vocabulary-context/vocabulary-context-background.png';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';
import { keepKoreanWordsTogether } from '@/src/shared/text/koreanLineBreak';

import { renderTextWithTargetWord } from './renderTextWithTargetWord';
import { styles } from './VocabularyContextPlay.styles';
import type { UseVocabularyContextPlayResult } from '../model/useVocabularyContextPlay';

type VocabularyContextPlayProps = UseVocabularyContextPlayResult & {
  startPractice?: () => void;
};

const KOREAN_TEXT = {
  title: '뜻을 찾아라! - 이 말은 무슨 뜻일까?',
  intro:
    '',
  start: '시작하기',
  sttTime: '말하기',
  sttPrompt: '왜 그렇게 생각했나요?',
  sttGuide: '답을 고른 이유를 지금 말해주세요!',
  skipStt: '말하기 끝내기',
} as const;

function getMeaningQuestion(targetWord: string) {
  return `${targetWord}는 어떤 뜻일까요?`;
}

function getDisplayPassage(question: { passage: string; question: string }) {
  if (isInstructionText(question.passage) && !isInstructionText(question.question)) {
    return question.question;
  }

  return question.passage;
}

function isInstructionText(text: string) {
  return text.includes('문장을 읽고') && text.includes('뜻');
}

export function VocabularyContextPlay({
  currentQuestion,
  finishSttStep,
  isQuestionReady,
  isPreparingAssets,
  phase,
  selectOption,
  startGame,
  startPractice,
  sttSecondsLeft,
  sttText,
}: VocabularyContextPlayProps) {
  if (phase === 'intro') {
    return (
      <View style={styles.container}>
        <HiddenMountedImages
          sources={[
            vocabularyContextBackgroundImage,
            vocabularyIntroCookiesImage,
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
                source={vocabularyIntroCookiesImage}
                style={styles.introAssetImage}
              />
              <View style={styles.introMeaningPanel}>
                <Text style={styles.introMeaningTitle}>
                  간식이 두 개예요{'\n'}친구와 하나씩 나누었어요
                </Text>
                <View style={[styles.introMeaningOption, styles.introMeaningOptionPink]}>
                  <Text style={styles.introMeaningOptionText}>1. 숨기다</Text>
                </View>
                <View style={[styles.introMeaningOption, styles.introMeaningOptionPink]}>
                  <Text style={styles.introMeaningOptionText}>2. 버리다</Text>
                </View>
                <View style={[styles.introMeaningOption, styles.introMeaningOptionPink]}>
                  <Text style={styles.introMeaningOptionText}>3. 같이 먹는다</Text>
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
                <Text style={styles.arrowButtonLabel}>연습문제</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityState={{ disabled: isPreparingAssets }}
              disabled={isPreparingAssets}
              onPress={() => startGame()}
              style={({ pressed }) => [
                styles.arrowButton,
                isPreparingAssets && { opacity: 0.6 },
                pressed && !isPreparingAssets && styles.pressed,
              ]}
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
    <View style={styles.container}>
      {phase === 'question' && currentQuestion ? (
        <View style={styles.questionContent}>
          {currentQuestion.contextImage ? (
            <>
              <View style={styles.promptCard}>
                <Text style={styles.passage}>
                  {renderTextWithTargetWord({
                    targetWord: currentQuestion.targetWord,
                    targetWordStyle: styles.targetWord,
                    text: getDisplayPassage(currentQuestion),
                  })}
                </Text>
                <Text style={styles.question}>
                  {renderTextWithTargetWord({
                    targetWord: currentQuestion.targetWord,
                    targetWordStyle: styles.targetWord,
                    text: getMeaningQuestion(currentQuestion.targetWord),
                  })}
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
              <Text style={styles.passage}>
                {keepKoreanWordsTogether(getDisplayPassage(currentQuestion))}
              </Text>
              <Text style={styles.question}>
                {renderTextWithTargetWord({
                  targetWord: currentQuestion.targetWord,
                  targetWordStyle: styles.targetWord,
                  text: getMeaningQuestion(currentQuestion.targetWord),
                })}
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

          <Pressable onPress={finishSttStep} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
            <Text style={styles.primaryButtonText}>{KOREAN_TEXT.skipStt}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
