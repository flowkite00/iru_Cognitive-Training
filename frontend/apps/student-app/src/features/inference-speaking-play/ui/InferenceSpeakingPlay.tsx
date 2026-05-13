import { ImageBackground, Pressable, Text, View } from 'react-native';

import inferenceSpeakingBackgroundImage from '@/assets/images/inference-speaking/inference-speaking-background.png';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';
import { keepKoreanWordsTogether } from '@/src/shared/text/koreanLineBreak';

import { styles } from './InferenceSpeakingPlay.styles';
import type { UseInferenceSpeakingPlayResult } from '../model/useInferenceSpeakingPlay';

type InferenceSpeakingPlayProps = UseInferenceSpeakingPlayResult & {
  startPractice?: () => void;
};

const KOREAN_TEXT = {
  title: '추론 질문 답하기 - 왜 그랬을까요?',
  intro: '이야기를 읽고 단서를 연결해서 알맞은 답을 골라요. 이 게임은 4분 안에 진행돼요.',
  practice: '연습문제',
  start: '시작하기',
  sttGuide: '답을 고른 이유를 말해보세요.',
  sttPrompt: '왜 그렇게 생각했나요?',
  sttTime: '말하기',
  skipStt: '말하기 끝내기',
} as const;

export function InferenceSpeakingPlay({
  currentQuestion,
  finishSttStep,
  phase,
  selectOption,
  startGame,
  startPractice,
  sttSecondsLeft,
  sttText,
}: InferenceSpeakingPlayProps) {
  return (
    <View style={styles.container}>
      {phase === 'intro' ? (
        <HiddenMountedImages sources={[inferenceSpeakingBackgroundImage]} />
      ) : null}
      {phase === 'question' || phase === 'stt' ? (
        <ImageBackground
          imageStyle={styles.backgroundImage}
          resizeMode="cover"
          source={inferenceSpeakingBackgroundImage}
          style={styles.backgroundLayer}
        />
      ) : null}

      {phase === 'intro' ? (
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
      ) : null}

      {phase === 'question' && currentQuestion ? (
        <View style={styles.questionContent}>
          <View style={styles.contentColumn}>
            <View style={styles.promptCard}>
              <Text style={styles.passage}>
                {keepKoreanWordsTogether(currentQuestion.passage)}
              </Text>
              <Text style={styles.question}>
                {keepKoreanWordsTogether(currentQuestion.question)}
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
    </View>
  );
}
