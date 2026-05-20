import { Image } from 'expo-image';
import { useCallback, useMemo, useState } from 'react';
import {
  LayoutChangeEvent,
  Pressable,
  Text,
  View,
} from 'react-native';

import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import leftArrowImage from '@/assets/images/left_arrow.png';
import rightArrowImage from '@/assets/images/right_arrow.png';
import situationalSpeakingBackgroundImage from '@/assets/images/situational-speaking/situational-speaking-background.png';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';
import { keepKoreanWordsTogether } from '@/src/shared/text/koreanLineBreak';
import { ImageMountGate } from '@/src/shared/ui';

import { styles } from './SituationalSpeakingShared.styles';
import type { SituationalSpeakingChoice } from '../model/types';
import type { UseSituationalSpeakingPlayResult } from '../model/useSituationalSpeakingPlay';

type GameSize = {
  height: number;
  width: number;
};

type ResponsiveStyles = ReturnType<typeof createResponsiveStyles>;

type SituationalSpeakingPlayProps = UseSituationalSpeakingPlayResult & {
  startPractice?: () => void;
};

type ChoiceCardProps = {
  choice: SituationalSpeakingChoice;
  disabled: boolean;
  index: number;
  isSelected: boolean;
  onPress: (choice: SituationalSpeakingChoice) => void;
  responsiveStyles: ResponsiveStyles;
};

const RESPONSIVE_BASE_WIDTH = 960;
const RESPONSIVE_BASE_HEIGHT = 460;
const MIN_UI_SCALE = 0.68;
const MAX_UI_SCALE = 1.16;

const INTRO_TEXT = {
  area: '', // 고노고 스타일 인트로에서는 영역 라벨을 노출하지 않습니다.
  title: '상황에 맞는 말하기',
  description: '상황을 보고 어울리는 대답을 골라요.',
  start: '시작하기',
} as const;

const INTRO_DEMO = {
  answer: '고마워.',
  situation: '친구가 장난감을 빌려줬어요.',
} as const;

const STT_TEXT = {
  guide: '방금 고른 말을 소리 내어 말해보세요.',
  prompt: '마이크에 대고 말해보세요.',
  skip: '말하기 끝내기',
  time: '말하기 시간',
} as const;

export function SituationalSpeakingPlay({
  choices,
  completeRound,
  currentProblem,
  finishSttStep,
  isPreparingAssets,
  isQuestionReady,
  phase,
  selectedChoice,
  selectedChoiceId,
  sessionEnded,
  startGame,
  startPractice,
  sttSecondsLeft,
  sttText,
}: SituationalSpeakingPlayProps) {
  const [gameSize, setGameSize] = useState<GameSize>({ height: 0, width: 0 });

  const responsiveStyles = useMemo(() => createResponsiveStyles(gameSize), [gameSize]);
  const situationText = currentProblem.situation.trim();
  const speakerBubbleText =
    situationText.length > 0 ? situationText : currentProblem.speakerALine.trim();

  const handleChoicePress = useCallback(
    (choice: SituationalSpeakingChoice) => {
      if (!isQuestionReady || selectedChoiceId || sessionEnded) {
        return;
      }

      completeRound(choice);
    },
    [completeRound, isQuestionReady, selectedChoiceId, sessionEnded],
  );

  const handleGameLayout = useCallback((event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;
    const nextHeight = Math.round(height);
    const nextWidth = Math.round(width);

    setGameSize((current) =>
      current.height === nextHeight && current.width === nextWidth
        ? current
        : { height: nextHeight, width: nextWidth },
    );
  }, []);

  if (sessionEnded) {
    return <View style={[styles.gameShell, responsiveStyles.gameShell]} />;
  }

  if (phase === 'intro') {
    return (
      <View
        collapsable={false}
        onLayout={handleGameLayout}
        style={[styles.gameShell, responsiveStyles.gameShell]}
      >
        <HiddenMountedImages
          sources={[situationalSpeakingBackgroundImage, currentProblem.contextImage]}
        />
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{INTRO_TEXT.area}</Text>
          <Text style={styles.title}>{INTRO_TEXT.title}</Text>

          <SituationalIntroDemo />

          <View style={styles.actionRow}>
            {startPractice ? (
              <Pressable
                accessibilityRole="button"
                onPress={startPractice}
                style={({ pressed }) => [styles.arrowButton, pressed && styles.buttonPressed]}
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
            accessibilityLabel="start situational speaking session"
            accessibilityRole="button"
            accessibilityState={{ disabled: isPreparingAssets }}
            disabled={isPreparingAssets}
            onPress={() => startGame()}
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
              {isPreparingAssets ? '준비 중...' : INTRO_TEXT.start}
            </Text>
          </Pressable>
          </View>
        </View>
      </View>
    );
  }

  if (phase === 'stt') {
    return (
      <View
        collapsable={false}
        onLayout={handleGameLayout}
        style={[styles.gameShell, responsiveStyles.gameShell]}
      >
        <View style={styles.centerContent}>
          <View style={styles.sttCard}>
            <Text style={styles.sttPrompt}>{STT_TEXT.prompt}</Text>
            <Text style={styles.sttGuide}>{keepKoreanWordsTogether(STT_TEXT.guide)}</Text>
            <View style={styles.sttStatusBox}>
              <View style={styles.sttTimerBadge}>
                <Text style={styles.sttTimer}>
                  {STT_TEXT.time} {sttSecondsLeft}초
                </Text>
              </View>
              <Text style={styles.sttText}>{keepKoreanWordsTogether(sttText)}</Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={finishSttStep}
            style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.startButtonText}>{STT_TEXT.skip}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <ImageMountGate
      collapsable={false}
      onLayout={handleGameLayout}
      source={situationalSpeakingBackgroundImage}
      style={[styles.gameShell, responsiveStyles.gameShell]}
    >
      <View style={[styles.board, responsiveStyles.board]}>
        <View style={[styles.dialogGrid, responsiveStyles.dialogGrid]}>
          <View style={[styles.dialogColumn, responsiveStyles.dialogColumn]}>
            <View style={[styles.speechBubble, responsiveStyles.speechBubble]}>
              <View style={[styles.speechBadge, responsiveStyles.speechBadge]}>
                <Text style={[styles.speechBadgeText, responsiveStyles.speechBadgeText]}>A</Text>
              </View>
              <Text style={[styles.speechText, responsiveStyles.speechText]}>
                {keepKoreanWordsTogether(speakerBubbleText)}
              </Text>
            </View>

            <View style={styles.scenePanel}>
              <Image
                cachePolicy="memory-disk"
                contentFit="contain"
                source={currentProblem.contextImage}
                style={styles.sceneImage}
              />
            </View>
          </View>

          <View style={[styles.dialogColumn, responsiveStyles.dialogColumn]}>
            <View
              style={[
                styles.speechBubble,
                responsiveStyles.speechBubble,
                styles.dropBubble,
                selectedChoice && styles.dropBubbleFilled,
              ]}
            >
              <View style={[styles.speechBadge, responsiveStyles.speechBadge, styles.bSpeechBadge]}>
                <Text style={[styles.speechBadgeText, responsiveStyles.speechBadgeText]}>B</Text>
              </View>
              <Text
                style={[
                  selectedChoice ? styles.speechText : styles.dropPlaceholder,
                  selectedChoice ? responsiveStyles.speechText : responsiveStyles.dropPlaceholder,
                ]}
              >
                {selectedChoice ? keepKoreanWordsTogether(selectedChoice.text) : '?'}
              </Text>
            </View>

            <View style={[styles.choiceColumn, responsiveStyles.choiceColumn]}>
              {choices.map((choice, index) => (
                <ChoiceCard
                  choice={choice}
                  disabled={!isQuestionReady || !!selectedChoiceId || sessionEnded}
                  index={index}
                  isSelected={selectedChoiceId === choice.id}
                  key={choice.id}
                  onPress={handleChoicePress}
                  responsiveStyles={responsiveStyles}
                />
              ))}
            </View>
          </View>
        </View>

      </View>
    </ImageMountGate>
  );
}

function SituationalIntroDemo() {
  return (
    <View style={styles.demoConversation}>
      <View style={styles.demoSpeechBubble}>
        <Image
          contentFit="cover"
          pointerEvents="none"
          source={introIvoryPaperTextureImage}
          style={styles.demoSpeechBubbleBackground}
        />
        <Text style={styles.demoSpeakerText}>A</Text>
        <Text style={styles.demoSpeechText}>{keepKoreanWordsTogether(INTRO_DEMO.situation)}</Text>
      </View>
      <View style={[styles.demoSpeechBubble, styles.demoAnswerBubble]}>
        <Image
          contentFit="cover"
          pointerEvents="none"
          source={introIvoryPaperTextureImage}
          style={styles.demoSpeechBubbleBackground}
        />
        <Text style={styles.demoSpeakerText}>B</Text>
        <Text style={styles.demoSpeechText}>{INTRO_DEMO.answer}</Text>
      </View>
    </View>
  );
}

function ChoiceCard({
  choice,
  disabled,
  index,
  isSelected,
  onPress,
  responsiveStyles,
}: ChoiceCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected: isSelected }}
      disabled={disabled}
      onPress={() => onPress(choice)}
      style={({ pressed }) => [
        styles.choiceCard,
        responsiveStyles.choiceCard,
        isSelected && styles.choiceCardSelected,
        disabled && styles.choiceCardDisabled,
        pressed && !disabled && styles.choiceCardDragging,
      ]}
    >
      <Text style={[styles.choiceText, responsiveStyles.choiceText]}>
        {index + 1}. {keepKoreanWordsTogether(choice.text)}
      </Text>
    </Pressable>
  );
}

function createResponsiveStyles(size: GameSize) {
  const availableWidth = Math.max(size.width - 20, 1);
  const availableHeight = Math.max(size.height - 20, 1);
  const rawScale =
    size.width > 0 && size.height > 0
      ? Math.min(availableWidth / RESPONSIVE_BASE_WIDTH, availableHeight / RESPONSIVE_BASE_HEIGHT)
      : 1;
  const scale = clamp(rawScale, MIN_UI_SCALE, MAX_UI_SCALE);

  return {
    board: {
      borderRadius: scaleValue(26, scale),
      padding: scaleValue(18, scale),
    },
    choiceCard: {
      borderRadius: scaleValue(22, scale),
      borderWidth: Math.max(1, scaleValue(2, scale)),
      minHeight: scaleValue(86, scale),
      paddingHorizontal: scaleValue(22, scale),
      paddingVertical: scaleValue(14, scale),
      shadowRadius: scaleValue(8, scale),
    },
    choiceColumn: {
      paddingVertical: scaleValue(2, scale),
    },
    choiceText: {
      fontSize: scaleValue(22, scale),
      lineHeight: scaleValue(31, scale),
    },
    dialogColumn: {
      gap: scaleValue(14, scale),
    },
    dialogGrid: {
      gap: scaleValue(18, scale),
    },
    dropPlaceholder: {
      fontSize: scaleValue(40, scale),
      lineHeight: scaleValue(46, scale),
    },
    gameShell: {
      padding: scaleValue(10, scale),
    },
    introArea: {
      fontSize: scaleValue(18, scale),
    },
    introCard: {
      borderRadius: scaleValue(22, scale),
      paddingHorizontal: scaleValue(30, scale),
      paddingVertical: scaleValue(26, scale),
    },
    introDescription: {
      fontSize: scaleValue(18, scale),
      lineHeight: scaleValue(27, scale),
      marginBottom: scaleValue(24, scale),
    },
    introTitle: {
      fontSize: scaleValue(32, scale),
      marginBottom: scaleValue(12, scale),
    },
    speechBadge: {
      height: scaleValue(42, scale),
      marginRight: scaleValue(12, scale),
      width: scaleValue(42, scale),
    },
    speechBadgeText: {
      fontSize: scaleValue(22, scale),
    },
    speechBubble: {
      borderRadius: scaleValue(20, scale),
      borderWidth: Math.max(1, scaleValue(2, scale)),
      minHeight: scaleValue(104, scale),
      paddingHorizontal: scaleValue(20, scale),
      paddingVertical: scaleValue(16, scale),
      shadowRadius: scaleValue(8, scale),
    },
    speechText: {
      fontSize: scaleValue(20, scale),
      lineHeight: scaleValue(28, scale),
    },
    startButton: {
      borderRadius: scaleValue(14, scale),
      minWidth: scaleValue(140, scale),
      paddingHorizontal: scaleValue(18, scale),
      paddingVertical: scaleValue(12, scale),
    },
    startButtonText: {
      fontSize: scaleValue(16, scale),
    },
  };
}

function scaleValue(value: number, scale: number) {
  return Math.round(value * scale);
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}
