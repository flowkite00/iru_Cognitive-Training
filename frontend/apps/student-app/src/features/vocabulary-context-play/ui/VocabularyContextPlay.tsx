import { ImageBackground, Pressable, Text, View } from 'react-native';

import vocabularyContextBackgroundImage from '@/assets/images/vocabulary-context/vocabulary-context-background.png';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';
import { keepKoreanWordsTogether } from '@/src/shared/text/koreanLineBreak';

import { styles } from './VocabularyContextPlay.styles';
import type { UseVocabularyContextPlayResult } from '../model/useVocabularyContextPlay';

type VocabularyContextPlayProps = UseVocabularyContextPlayResult & {
  startPractice?: () => void;
};

const KOREAN_TEXT = {
  title: '어휘 맥락 이해 - 무슨 뜻일까요',
  intro:
    '문장 속 힌트를 찾아 밑줄 친 말의 뜻을 골라요.\n이번 문제는 왜 그렇게 생각했는지 말로 설명해줘야 해요!',
  start: '시작하기',
  sttTime: '말하기',
  sttPrompt: '왜 그렇게 생각했나요?',
  sttGuide: '답을 고른 이유를 지금 말해주세요!',
  skipStt: '말하기 끝내기',
} as const;

export function VocabularyContextPlay({
  currentQuestion,
  finishSttStep,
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
        <HiddenMountedImages sources={[vocabularyContextBackgroundImage]} />
        <View style={styles.centerContent}>
          <Text style={styles.title}>{KOREAN_TEXT.title}</Text>
          <Text style={styles.description}>{keepKoreanWordsTogether(KOREAN_TEXT.intro)}</Text>
          <View style={styles.introButtonRow}>
            {startPractice ? (
              <Pressable
                onPress={startPractice}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
              >
                <Text style={styles.secondaryButtonText}>연습문제</Text>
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
    <ImageBackground
      imageStyle={styles.backgroundImage}
      resizeMode="cover"
      source={vocabularyContextBackgroundImage}
      style={styles.container}
    >
      {phase === 'question' && currentQuestion ? (
        <View style={styles.questionContent}>
          <View style={styles.promptCard}>
            <Text style={styles.passage}>{keepKoreanWordsTogether(currentQuestion.passage)}</Text>
            <Text style={styles.question}>
              {renderTextWithTargetWord(currentQuestion.question, currentQuestion.targetWord)}
            </Text>
          </View>

          <View style={styles.optionGrid}>
            {currentQuestion.options.map((option) => (
              <Pressable
                key={option.id}
                onPress={() => selectOption(option.id)}
                style={({ pressed }) => [styles.optionButton, pressed && styles.pressed]}
              >
                <Text style={styles.optionText}>{keepKoreanWordsTogether(option.text)}</Text>
              </Pressable>
            ))}
          </View>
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
    </ImageBackground>
  );
}

function renderTextWithTargetWord(text: string, targetWord: string) {
  const target = targetWord.trim();
  const targetIndex = target ? text.indexOf(target) : -1;

  if (targetIndex < 0) {
    return keepKoreanWordsTogether(text);
  }

  return (
    <>
      {keepKoreanWordsTogether(text.slice(0, targetIndex))}
      <Text style={styles.targetWord}>{keepKoreanWordsTogether(target)}</Text>
      {keepKoreanWordsTogether(text.slice(targetIndex + target.length))}
    </>
  );
}
