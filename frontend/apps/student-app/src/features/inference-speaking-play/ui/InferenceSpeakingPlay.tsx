import { Image } from 'expo-image';
import { ImageBackground, Pressable, Text, View } from 'react-native';

import inferenceSpeakingBackgroundImage from '@/assets/images/inference-speaking/inference-speaking-background.png';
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
  intro: '이야기를 듣고 알맞은 답을 고른 뒤 말해보세요.',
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
          <View style={styles.introButtonRow}>
            {startPractice ? (
              <Pressable
                onPress={startPractice}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
              >
                <Text style={styles.secondaryButtonText}>{KOREAN_TEXT.practice}</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={startGame}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.primaryButtonText}>{KOREAN_TEXT.start}</Text>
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
