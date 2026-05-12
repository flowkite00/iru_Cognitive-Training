import { Image, ImageBackground, Pressable, Text, View } from 'react-native';

import soundTapCandyImage from '@/assets/images/sound-tap/candy.png';
import soundTapIcecreamImage from '@/assets/images/sound-tap/icecream.png';
import soundTapBackgroundImage from '@/assets/images/sound-tap/sound-tap-background.png';

import { styles } from './SoundTapPlay.styles';
import type { UseSoundTapPlayResult } from '../model/useSoundTapPlay';

type SoundTapPlayProps = UseSoundTapPlayResult & {
  introMode?: 'game' | 'practice';
  returnToGame?: () => void;
  startPractice?: () => void;
};

const KOREAN_TEXT = {
  area: '주의력',
  hold: '기다려요',
  nonTarget: '아이스크림',
  start: '시작하기',
  tapNow: '지금 탭!',
  target: '사탕',
  title: '소리나면 탭하기',
  waiting: '소리를 기다려요',
} as const;

const PRACTICE_TEXT = {
  completeBody: '소리를 듣고 언제 눌러야 하는지 연습했어요. 이제 실제 게임으로 돌아갈 수 있어요.',
  completeTitle: '연습 완료',
  description: '소리가 나오면 바로 사탕을 눌러요. 아이스크림이 나오면 누르지 않고 기다려요.',
  goToGame: '게임으로 돌아가기',
  retry: '다시해보기',
  start: '연습 시작',
  title: '소리나면 탭하기 연습문제',
} as const;

const TARGET_IMAGE = soundTapCandyImage;
const NON_TARGET_IMAGE = soundTapIcecreamImage;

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
      {phase === 'intro' ? (
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
          <Text style={styles.title}>
            {introMode === 'practice' ? PRACTICE_TEXT.title : KOREAN_TEXT.title}
          </Text>
          <Text style={styles.description}>
            {introMode === 'practice' ? (
              PRACTICE_TEXT.description
            ) : (
              <>
                <Text>소리가 나면 </Text>
                <Text style={styles.targetObjectText}>{KOREAN_TEXT.target}</Text>
                <Text>은 </Text>
                <Text style={styles.targetText}>바로 탭</Text>
                <Text>, </Text>
                <Text style={styles.nonTargetObjectText}>{KOREAN_TEXT.nonTarget}</Text>
                <Text>은 </Text>
                <Text style={styles.nonTargetText}>누르지 않고 기다려요</Text>
                <Text>.{'\n'}소리가 난 뒤 그림을 보고 빠르게 판단해요.</Text>
              </>
            )}
          </Text>

          {introMode === 'practice' ? <PracticeGuide /> : <DemoImages />}

          <View style={styles.actionRow}>
            {introMode === 'practice' && returnToGame ? (
              <Pressable
                onPress={returnToGame}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.secondaryButtonText}>{PRACTICE_TEXT.goToGame}</Text>
              </Pressable>
            ) : null}
            {introMode === 'game' && startPractice ? (
              <Pressable
                onPress={startPractice}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.secondaryButtonText}>연습문제</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={startGame}
              style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.startButtonText}>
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
        <ImageBackground
          imageStyle={styles.backgroundImage}
          resizeMode="cover"
          source={soundTapBackgroundImage}
          style={styles.backgroundLayer}
        >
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
        </ImageBackground>
      ) : null}
    </Pressable>
  );
}

function DemoImages() {
  return (
    <View style={styles.demoRow}>
      <Image
        resizeMode="contain"
        source={TARGET_IMAGE}
        style={styles.demoImage}
      />
      <Image
        resizeMode="contain"
        source={NON_TARGET_IMAGE}
        style={styles.demoImage}
      />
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
        <Text style={[styles.practiceRuleTitle, styles.targetText]}>사탕</Text>
        <Text style={styles.practiceRuleText}>보이면 바로 탭해요.</Text>
      </View>
      <View style={styles.practiceRuleCard}>
        <Image
          resizeMode="contain"
          source={NON_TARGET_IMAGE}
          style={styles.practiceRuleImage}
        />
        <Text style={[styles.practiceRuleTitle, styles.nonTargetText]}>아이스크림</Text>
        <Text style={styles.practiceRuleText}>누르지 않고 기다려요.</Text>
      </View>
    </View>
  );
}
