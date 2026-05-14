import { Image as ExpoImage } from 'expo-image';
import { Image, Pressable, Text, View } from 'react-native';

import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import leftArrowImage from '@/assets/images/left_arrow.png';
import greenBalloonImage from '@/assets/images/n-back/green_ballroon.png';
import redBalloonImage from '@/assets/images/n-back/red_balloon.png';
import rightArrowImage from '@/assets/images/right_arrow.png';
import soundTapBackgroundImage from '@/assets/images/sound-tap/sound-tap-background.png';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';

import { styles } from './SoundTapPlay.styles';
import type { UseSoundTapPlayResult } from '../model/useSoundTapPlay';

type SoundTapPlayProps = UseSoundTapPlayResult & {
  introMode?: 'game' | 'practice';
  returnToGame?: () => void;
  startPractice?: () => void;
};

const KOREAN_TEXT = {
  area: '', // 고노고 스타일 인트로에서는 영역 라벨을 노출하지 않습니다.
  description: '', // 규칙 설명은 카드 안에서 보여주기 때문에 상단 설명은 비워둡니다.
  start: '시작하기',
  title: '소리가 나면 탭하기',
} as const;

const PRACTICE_TEXT = {
  completeBody: '소리를 듣고 언제 눌러야 하는지 연습했어요. 이제 실제 게임으로 돌아갈 수 있어요.',
  completeTitle: '연습 완료',
  description: '소리가 나오면 빨간 풍선을 누르고, 초록 풍선이 나오면 누르지 않고 기다려요.',
  goToGame: '게임으로 돌아가기',
  retry: '다시 해보기',
  start: '연습 시작',
  title: '소리가 나면 탭하기 연습문제',
} as const;

const TARGET_IMAGE = redBalloonImage;
const NON_TARGET_IMAGE = greenBalloonImage;

export function SoundTapPlay({
  currentTrial,
  handleTap,
  isGoSignal,
  introMode = 'game',
  lastFeedback,
  phase,
  returnToGame,
  startGame,
  startPractice,
  targetPosition,
}: SoundTapPlayProps) {
  const showSignal = phase === 'signal';
  const showWaitingDot = phase === 'waiting' || phase === 'transition';
  const signalImage = isGoSignal ? TARGET_IMAGE : NON_TARGET_IMAGE;

  return (
    <Pressable
      onPress={handleTap}
      style={({ pressed }) => [styles.container, pressed && styles.fieldPressed]}
    >
      {phase === 'intro' ? <HiddenMountedImages sources={[soundTapBackgroundImage]} /> : null}
      {phase === 'intro' ? (
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
          <Text style={styles.title}>
            {introMode === 'practice' ? PRACTICE_TEXT.title : KOREAN_TEXT.title}
          </Text>
          <Text style={styles.description}>
            {introMode === 'practice' ? PRACTICE_TEXT.description : KOREAN_TEXT.description}
          </Text>

          {introMode === 'practice' ? <PracticeGuide /> : <DemoImages />}

          <View style={styles.introButtonRow}>
            {introMode === 'practice' && returnToGame ? (
              <Pressable
                onPress={returnToGame}
                style={({ pressed }) => [styles.arrowButton, pressed && styles.buttonPressed]}
              >
                <ExpoImage
                  contentFit="contain"
                  pointerEvents="none"
                  source={leftArrowImage}
                  style={styles.arrowButtonImage}
                />
                <Text style={styles.arrowButtonLabel}>{PRACTICE_TEXT.goToGame}</Text>
              </Pressable>
            ) : null}
            {introMode === 'game' && startPractice ? (
              <Pressable
                onPress={startPractice}
                style={({ pressed }) => [styles.arrowButton, pressed && styles.buttonPressed]}
              >
                <ExpoImage
                  contentFit="contain"
                  pointerEvents="none"
                  source={leftArrowImage}
                  style={styles.arrowButtonImage}
                />
                <Text style={styles.arrowButtonLabel}>연습문제</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={startGame}
              style={({ pressed }) => [styles.arrowButton, pressed && styles.buttonPressed]}
            >
              <ExpoImage
                contentFit="contain"
                pointerEvents="none"
                source={rightArrowImage}
                style={styles.arrowButtonImage}
              />
              <Text style={styles.arrowButtonLabel}>
                {introMode === 'practice' ? PRACTICE_TEXT.start : KOREAN_TEXT.start}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {phase === 'done' && introMode === 'practice' ? (
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
          <Text style={styles.title}>{PRACTICE_TEXT.completeTitle}</Text>
          <Text style={styles.description}>{PRACTICE_TEXT.completeBody}</Text>
          <View style={styles.actionRow}>
            <Pressable
              onPress={startGame}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.secondaryButtonText}>{PRACTICE_TEXT.retry}</Text>
            </Pressable>
            {returnToGame ? (
              <Pressable
                onPress={returnToGame}
                style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.startButtonText}>{PRACTICE_TEXT.goToGame}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      {phase === 'waiting' || phase === 'signal' || phase === 'transition' ? (
        <View style={styles.backgroundLayer}>
          <View style={styles.playField}>
            {showWaitingDot ? <View style={styles.readyDot} /> : null}

            {introMode === 'practice' && phase === 'transition' && lastFeedback ? (
              <View
                style={[
                  styles.feedbackPanel,
                  lastFeedback.isCorrect ? styles.correctPanel : styles.wrongPanel,
                ]}
              >
                <Text
                  style={[
                    styles.feedbackTitle,
                    lastFeedback.isCorrect ? styles.correctText : styles.wrongText,
                  ]}
                >
                  {lastFeedback.isCorrect ? '정답!' : '괜찮아요'}
                </Text>
                <Text style={styles.feedbackMessage}>{lastFeedback.message}</Text>
              </View>
            ) : null}

            {showSignal && currentTrial ? (
              <Image
                resizeMode="contain"
                source={signalImage}
                style={[styles.signalImage, { left: targetPosition.left, top: targetPosition.top }]}
              />
            ) : null}
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}

function DemoImages() {
  return (
    <View style={styles.demoRow}>
      <View style={styles.demoGuideCard}>
        <ExpoImage
          contentFit="cover"
          pointerEvents="none"
          source={introIvoryPaperTextureImage}
          style={styles.demoGuideBackground}
        />
        <View style={[styles.ruleBadge, styles.goBadge]}>
          <Text style={styles.goBadgeText}>O</Text>
        </View>
        <Image resizeMode="contain" source={TARGET_IMAGE} style={styles.demoImage} />
        <Text style={styles.demoLabel}>빨간 풍선</Text>
        <Text style={styles.demoDescription}>보이면 바로 눌러요.</Text>
      </View>
      <View style={styles.demoGuideCard}>
        <ExpoImage
          contentFit="cover"
          pointerEvents="none"
          source={introIvoryPaperTextureImage}
          style={styles.demoGuideBackground}
        />
        <View style={[styles.ruleBadge, styles.noGoBadge]}>
          <Text style={styles.noGoBadgeText}>X</Text>
        </View>
        <Image resizeMode="contain" source={NON_TARGET_IMAGE} style={styles.demoImage} />
        <Text style={styles.demoLabel}>초록 풍선</Text>
        <Text style={styles.demoDescription}>보이면 기다려요.</Text>
      </View>
    </View>
  );
}

function PracticeGuide() {
  return (
    <View style={styles.practiceRuleRow}>
      <View style={styles.practiceRuleCard}>
        <Image
          resizeMode="contain"
          source={TARGET_IMAGE}
          style={styles.practiceRuleImage}
        />
        <Text style={[styles.practiceRuleTitle, styles.targetText]}>빨간 풍선</Text>
        <Text style={styles.practiceRuleText}>보이면 바로 탭해요.</Text>
      </View>
      <View style={styles.practiceRuleCard}>
        <Image
          resizeMode="contain"
          source={NON_TARGET_IMAGE}
          style={styles.practiceRuleImage}
        />
        <Text style={[styles.practiceRuleTitle, styles.nonTargetText]}>초록 풍선</Text>
        <Text style={styles.practiceRuleText}>누르지 않고 기다려요.</Text>
      </View>
    </View>
  );
}
