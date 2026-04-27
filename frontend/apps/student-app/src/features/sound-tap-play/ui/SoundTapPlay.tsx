import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { UseSoundTapPlayResult } from '../model/useSoundTapPlay';

const KOREAN_TEXT = {
  area: '주의력',
  title: '소리 나면 탭하기',
  description:
    '소리가 들리면 동그라미를 톡 눌러요. 낮고 다른 소리가 나거나, 소리가 나기 전에 누르면 기다리는 연습이에요.',
  start: '시작하기',
  waiting: '소리를 기다려요',
  target: '표적',
  nonTarget: '비표적',
  tapNow: '지금 톡!',
  hold: '기다려요',
  doneTitle: '끝났어요!',
  doneDescription: '소리 듣기 놀이를 모두 마쳤어요.',
  restart: '다시하기',
  correctCount: '잘한 문제',
  meanRt: '평균 반응',
  omission: '놓친 소리',
  early: '조기 탭',
  falseAlarm: '참기 실패',
} as const;

export function SoundTapPlay({
  currentTrial,
  handleTap,
  isGoSignal,
  phase,
  responseTimeMs,
  startGame,
  summary,
  targetPosition,
}: UseSoundTapPlayResult) {
  const showTarget = phase === 'signal';
  const showWaitingDot = phase === 'waiting' || phase === 'transition';
  const signalLabel = isGoSignal ? KOREAN_TEXT.target : KOREAN_TEXT.nonTarget;

  return (
    <Pressable onPress={handleTap} style={({ pressed }) => [styles.container, pressed && styles.fieldPressed]}>
      {phase === 'intro' ? (
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
          <Text style={styles.title}>{KOREAN_TEXT.title}</Text>
          <Text style={styles.description}>{KOREAN_TEXT.description}</Text>

          <View style={styles.demoRow}>
            <View style={[styles.demoCircle, styles.targetCircle]}>
              <Text style={styles.demoCircleText}>{KOREAN_TEXT.target}</Text>
            </View>
            <View style={[styles.demoCircle, styles.nonTargetCircle]}>
              <Text style={styles.demoCircleText}>{KOREAN_TEXT.nonTarget}</Text>
            </View>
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
            <View
              style={[
                styles.signalCircle,
                isGoSignal ? styles.targetCircle : styles.nonTargetCircle,
                { left: targetPosition.left, top: targetPosition.top },
              ]}
            >
              <Text style={styles.signalText}>{signalLabel}</Text>
            </View>
          ) : null}

          <Text style={styles.responseGuide}>응답 시간 {responseTimeMs}ms</Text>
        </View>
      ) : null}

      {phase === 'done' ? (
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{KOREAN_TEXT.area}</Text>
          <Text style={styles.title}>{KOREAN_TEXT.doneTitle}</Text>
          <Text style={styles.description}>{KOREAN_TEXT.doneDescription}</Text>

          <View style={styles.summaryGrid}>
            <SummaryItem label={KOREAN_TEXT.correctCount} value={`${summary.correctCount}`} />
            <SummaryItem label={KOREAN_TEXT.meanRt} value={summary.meanReactionTimeMs ? `${summary.meanReactionTimeMs}ms` : '-'} />
            <SummaryItem label={KOREAN_TEXT.omission} value={`${summary.omissionCount}`} />
            <SummaryItem label={KOREAN_TEXT.early} value={`${summary.prematureCount}`} />
            <SummaryItem label={KOREAN_TEXT.falseAlarm} value={`${summary.falseAlarmCount}`} />
          </View>

          <Pressable onPress={startGame} style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}>
            <Text style={styles.startButtonText}>{KOREAN_TEXT.restart}</Text>
          </Pressable>
        </View>
      ) : null}
    </Pressable>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryItem}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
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
  demoRow: {
    flexDirection: 'row',
    gap: 24,
    marginBottom: 28,
  },
  demoCircle: {
    alignItems: 'center',
    borderColor: '#242424',
    borderRadius: 999,
    borderWidth: 2,
    height: 84,
    justifyContent: 'center',
    width: 84,
  },
  demoCircleText: {
    color: '#242424',
    fontSize: 15,
    fontWeight: '800',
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
  signalCircle: {
    alignItems: 'center',
    borderColor: '#242424',
    borderRadius: 999,
    borderWidth: 2,
    height: '20%',
    justifyContent: 'center',
    minHeight: 72,
    minWidth: 72,
    position: 'absolute',
    width: '20%',
  },
  targetCircle: {
    backgroundColor: '#f8df80',
  },
  nonTargetCircle: {
    backgroundColor: '#d8e1eb',
  },
  signalText: {
    color: '#242424',
    fontSize: 17,
    fontWeight: '900',
  },
  responseGuide: {
    bottom: 16,
    color: '#7a7a7a',
    fontSize: 13,
    fontWeight: '700',
    left: 0,
    position: 'absolute',
    right: 0,
    textAlign: 'center',
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
    marginBottom: 24,
    maxWidth: 560,
  },
  summaryItem: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 10,
    borderWidth: 2,
    minWidth: 96,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  summaryLabel: {
    color: '#5b5b5b',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  summaryValue: {
    color: '#242424',
    fontSize: 18,
    fontWeight: '900',
  },
  buttonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  fieldPressed: {
    opacity: 0.96,
  },
});

