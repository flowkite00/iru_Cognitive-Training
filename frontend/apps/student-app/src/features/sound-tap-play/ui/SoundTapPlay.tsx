import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import targetImage from '@/assets/images/games/attention/sound-tap/candy.png';
import nonTargetImage from '@/assets/images/games/attention/sound-tap/icecream.png';

import type { UseSoundTapPlayResult } from '../model/useSoundTapPlay';

const KOREAN_TEXT = {
  area: '주의력',
  title: '소리 나면 탭하기',
  start: '시작하기',
  waiting: '소리를 기다려요',
  target: '표적',
  nonTarget: '비표적',
  tapNow: '지금 톡!',
  hold: '기다려요',
} as const;

const TARGET_IMAGE = targetImage;
const NON_TARGET_IMAGE = nonTargetImage;

export function SoundTapPlay({
  currentTrial,
  handleTap,
  isGoSignal,
  phase,
  startGame,
  targetPosition,
}: UseSoundTapPlayResult) {
  const showTarget = phase === 'signal';
  const showWaitingDot = phase === 'waiting' || phase === 'transition';
  const signalImage = isGoSignal ? TARGET_IMAGE : NON_TARGET_IMAGE;

  return (
    <Pressable onPress={handleTap} style={({ pressed }) => [styles.container, pressed && styles.fieldPressed]}>
      {phase === 'intro' ? (
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
          <Text style={styles.title}>{KOREAN_TEXT.title}</Text>
          <Text style={styles.description}>
            <Text>소리가 들리면 </Text>
            <Text style={styles.targetObjectText}>사탕</Text>
            <Text>을 톡 </Text>
            <Text style={styles.targetText}>눌러요</Text>
            <Text>. </Text>
            <Text style={styles.nonTargetObjectText}>아이스크림</Text>
            <Text>이 나오면 </Text>
            <Text style={styles.nonTargetText}>누르지 말고</Text>
            <Text> 기다려요.{'\n'}소리가 나기 전에 먼저 누르지 않도록 해요.</Text>
          </Text>

          <View style={styles.demoRow}>
            <Image source={TARGET_IMAGE} style={styles.demoImage} resizeMode="contain" />
            <Image source={NON_TARGET_IMAGE} style={styles.demoImage} resizeMode="contain" />
          </View>

          <Pressable onPress={startGame} style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}>
            <Text style={styles.startButtonText}>{KOREAN_TEXT.start}</Text>
          </Pressable>
        </View>
      ) : null}

      {phase === 'waiting' || phase === 'signal' || phase === 'transition' ? (
        <View style={styles.playField}>
          <View style={styles.guideBadge}>
            <Text style={styles.guideText}>
              {phase === 'signal' ? (isGoSignal ? KOREAN_TEXT.tapNow : KOREAN_TEXT.hold) : KOREAN_TEXT.waiting}
            </Text>
          </View>

          {showWaitingDot ? <View style={styles.readyDot} /> : null}

          {showTarget && currentTrial ? (
            <Image
              source={signalImage}
              style={[
                styles.signalImage,
                { left: targetPosition.left, top: targetPosition.top },
              ]}
              resizeMode="contain"
            />
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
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
  description: {
    color: '#4d4d4d',
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 26,
    marginBottom: 24,
    maxWidth: 620,
    textAlign: 'center',
  },
  targetText: {
    color: '#1d5fd7',
  },
  targetObjectText: {
    color: '#1d5fd7',
    fontWeight: '900',
  },
  nonTargetText: {
    color: '#d92d20',
  },
  nonTargetObjectText: {
    color: '#d92d20',
    fontWeight: '900',
  },
  demoRow: {
    flexDirection: 'row',
    gap: 24,
    marginBottom: 28,
  },
  demoImage: {
    height: 180,
    width: 180,
  },
  startButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 14,
    minWidth: 180,
    paddingHorizontal: 28,
    paddingVertical: 15,
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  playField: {
    flex: 1,
    position: 'relative',
  },
  guideBadge: {
    alignSelf: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 999,
    borderWidth: 2,
    marginTop: 18,
    paddingHorizontal: 22,
    paddingVertical: 8,
  },
  guideText: {
    color: '#242424',
    fontSize: 17,
    fontWeight: '800',
  },
  readyDot: {
    alignSelf: 'center',
    backgroundColor: '#d6ead0',
    borderRadius: 999,
    height: 18,
    marginTop: 88,
    width: 18,
  },
  signalImage: {
    height: '48%',
    position: 'absolute',
    width: '48%',
  },
  buttonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  fieldPressed: {
    opacity: 0.96,
  },
});

