import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';

import { buildTrialResult, mockNBackSession, type NBackTrialResult } from '@/src/features/n-back';
import { GameLayout } from '@/src/widgets/game-layout';

const BLANK_DURATION_MS = 1000;
const SHOW_DEBUG_BORDERS = false;

const STORE_IMAGE = require('../../../assets/images/n-back/store.png');

const SNACK_IMAGES: ImageSourcePropType[] = [
  require('../../../assets/images/n-back/candy-fluff.png'),
  require('../../../assets/images/n-back/churros.png'),
  require('../../../assets/images/n-back/popcorn.png'),
];

const KOREAN_TEXT = {
  area: '기억력',
  title: 'N-BACK',
  introDescription:
    '현재 간식이 바로 전에 나온 간식과 같으면 눌러요. 다르면 누르지 않고 다음 간식을 기다려요.',
  introHint1: '간식의 순서를 기억하는 것이 중요해요.',
  introHint2: '같은 간식이 연속해서 나오면 바로 눌러주세요.',
  start: '시작하기',
  instruction: '이전 간식과 같으면 눌러요',
  tapHint: '같은 간식이면 눌러주세요',
} as const;

type NBackPhase = 'intro' | 'show' | 'blank' | 'finished';

export default function NBackScreen() {
  const session = mockNBackSession;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [phase, setPhase] = useState<NBackPhase>('intro');
  const [currentResult, setCurrentResult] = useState<NBackTrialResult | null>(null);
  const resultHistoryRef = useRef<NBackTrialResult[]>([]);
  const shownAtRef = useRef<number | null>(null);
  const snackScale = useRef(new Animated.Value(2)).current;

  const currentTrial = session.problems[currentIndex] ?? null;
  const currentSnack = currentTrial ? SNACK_IMAGES[currentTrial.assetIndex] : null;
  const hasSubmittedResponse = currentResult !== null;

  useEffect(() => {
    if (phase === 'intro' || phase === 'finished' || !currentTrial) {
      return;
    }

    if (phase === 'show') {
      shownAtRef.current = Date.now();

      const showTimer = setTimeout(() => {
        setPhase('blank');
      }, session.answerTimeMs);

      return () => clearTimeout(showTimer);
    }

    if (!currentResult) {
      const trialResult = buildTrialResult({
        reactionTimeMs: null,
        response: false,
        sessionId: session.session_id,
        trial: currentTrial,
        trialIndex: currentIndex,
      });

      setCurrentResult(trialResult);
      resultHistoryRef.current.push(trialResult);
    }

    const blankTimer = setTimeout(() => {
      if (currentIndex >= session.problemCount - 1) {
        setPhase('finished');
        return;
      }

      setCurrentIndex((prev) => prev + 1);
      setCurrentResult(null);
      setPhase('show');
    }, BLANK_DURATION_MS);

    return () => clearTimeout(blankTimer);
  }, [
    currentIndex,
    currentResult,
    currentTrial,
    phase,
    session.answerTimeMs,
    session.problemCount,
    session.session_id,
  ]);

  useEffect(() => {
    Animated.spring(snackScale, {
      damping: hasSubmittedResponse ? 10 : 14,
      mass: 0.9,
      stiffness: hasSubmittedResponse ? 180 : 220,
      toValue: hasSubmittedResponse ? 2.12 : 2,
      useNativeDriver: true,
      velocity: hasSubmittedResponse ? 1.2 : 0,
    }).start();
  }, [hasSubmittedResponse, snackScale]);

  useEffect(() => {
    if (phase !== 'finished') {
      return;
    }

    console.log('N-Back mock submission payload', resultHistoryRef.current);
  }, [phase]);

  const recordResponse = () => {
    if (phase !== 'show' || currentResult || !currentTrial) {
      return;
    }

    const startedAt = shownAtRef.current ?? Date.now();
    const reactionTimeMs = Date.now() - startedAt;
    const trialResult = buildTrialResult({
      reactionTimeMs,
      response: true,
      sessionId: session.session_id,
      trial: currentTrial,
      trialIndex: currentIndex,
    });

    setCurrentResult(trialResult);
    resultHistoryRef.current.push(trialResult);
  };

  const startGame = () => {
    setCurrentIndex(0);
    setCurrentResult(null);
    resultHistoryRef.current = [];
    shownAtRef.current = null;
    setPhase('show');
  };

  return (
    <GameLayout activeGameId="n-back" areaId="memory">
      {phase === 'intro' ? (
        <View style={styles.simpleIntroScreen}>
          <NBackIntroSection onStart={startGame} />
        </View>
      ) : (
        <ImageBackground
          imageStyle={styles.storeImage}
          resizeMode="contain"
          source={STORE_IMAGE}
          style={[styles.playAreaContent, SHOW_DEBUG_BORDERS && styles.debugPlayArea]}
        >
          <View style={[styles.overlay, SHOW_DEBUG_BORDERS && styles.debugOverlay]}>
            <View style={styles.instructionWrap}>
              <Animated.Text style={styles.instructionText}>{KOREAN_TEXT.instruction}</Animated.Text>
            </View>

            <View style={[styles.snackStage, SHOW_DEBUG_BORDERS && styles.debugSnackStage]}>
              {phase === 'show' && currentSnack ? (
                <Pressable
                  accessibilityHint={KOREAN_TEXT.tapHint}
                  accessibilityLabel="current snack"
                  accessibilityRole="button"
                  onPress={recordResponse}
                  style={({ pressed }) => [
                    styles.snackPressable,
                    SHOW_DEBUG_BORDERS && styles.debugSnackPressable,
                    pressed && styles.snackTouchPressed,
                    hasSubmittedResponse && styles.snackPressed,
                  ]}
                >
                  <Animated.Image
                    source={currentSnack}
                    style={[
                      styles.snackImage,
                      { transform: [{ scale: snackScale }] },
                      SHOW_DEBUG_BORDERS && styles.debugSnackImage,
                    ]}
                  />
                </Pressable>
              ) : (
                <View style={[styles.blankStage, SHOW_DEBUG_BORDERS && styles.debugBlankStage]} />
              )}
            </View>
          </View>
        </ImageBackground>
      )}
    </GameLayout>
  );
}

type NBackIntroSectionProps = {
  onStart: () => void;
};

function NBackIntroSection({ onStart }: NBackIntroSectionProps) {
  return (
    <View style={styles.introContainer}>
      <Text style={styles.introAreaText}>{KOREAN_TEXT.area}</Text>
      <Text style={styles.introTitle}>{KOREAN_TEXT.title}</Text>
      <Text style={styles.introDescription}>{KOREAN_TEXT.introDescription}</Text>

      <View style={styles.introPreviewRow}>
        {SNACK_IMAGES.map((snackImage, index) => (
          <View key={`snack-preview-${index}`} style={styles.introSnackPreview}>
            <Animated.Image source={snackImage} style={styles.introSnackImage} />
          </View>
        ))}
      </View>

      <View style={styles.introHintList}>
        <Text style={styles.introHintText}>- {KOREAN_TEXT.introHint1}</Text>
        <Text style={styles.introHintText}>- {KOREAN_TEXT.introHint2}</Text>
      </View>

      <Pressable onPress={onStart} style={({ pressed }) => [styles.startButton, pressed && styles.startButtonPressed]}>
        <Text style={styles.startButtonText}>{KOREAN_TEXT.start}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  simpleIntroScreen: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  playAreaContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'flex-end',
    paddingBottom: '0%',
    paddingHorizontal: '0%',
    paddingTop: '0%',
  },
  storeImage: {
    transform: [{ scaleX: 1.16 }, { scaleY: 1.09 }, { translateY: 20 }],
  },
  overlay: {
    alignItems: 'center',
    flex: 1,
    width: '100%',
  },
  introContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    maxWidth: 920,
    paddingHorizontal: 40,
    paddingVertical: 28,
    width: '100%',
  },
  introAreaText: {
    color: '#8a7f53',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 10,
  },
  introTitle: {
    color: '#1d1d1b',
    fontSize: 34,
    fontWeight: '900',
    marginBottom: 14,
    textAlign: 'center',
  },
  introDescription: {
    color: '#4d4d4d',
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 28,
    marginBottom: 24,
    maxWidth: 840,
    textAlign: 'center',
  },
  introPreviewRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 28,
    justifyContent: 'center',
    marginBottom: 24,
  },
  introSnackPreview: {
    alignItems: 'center',
    height: 148,
    justifyContent: 'center',
    width: 148,
  },
  introSnackImage: {
    height: 188,
    resizeMode: 'contain',
    width: 188,
  },
  introHintList: {
    gap: 8,
    marginBottom: 28,
  },
  introHintText: {
    color: '#5b5340',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  startButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 16,
    minWidth: 200,
    paddingHorizontal: 28,
    paddingVertical: 16,
  },
  startButtonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  instructionWrap: {
    alignSelf: 'center',
    position: 'absolute',
    top: '4%',
    zIndex: 2,
  },
  instructionText: {
    color: '#7a4a1d',
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
  },
  snackStage: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingBottom: '6%',
    width: '100%',
  },
  snackPressable: {
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ translateX: 6 }],
  },
  snackImage: {
    height: 220,
    resizeMode: 'contain',
    width: 220,
  },
  snackTouchPressed: {
    opacity: 0.82,
  },
  snackPressed: {
    opacity: 0.92,
  },
  blankStage: {
    height: 220,
    width: 220,
  },
  debugPlayArea: {
    borderColor: '#ff4d4f',
    borderWidth: 2,
  },
  debugOverlay: {
    borderColor: '#1677ff',
    borderWidth: 2,
  },
  debugSnackStage: {
    borderColor: '#52c41a',
    borderWidth: 2,
  },
  debugSnackImage: {
    borderColor: '#fa8c16',
    borderWidth: 2,
  },
  debugSnackPressable: {
    borderColor: '#36cfc9',
    borderWidth: 2,
  },
  debugBlankStage: {
    borderColor: '#faad14',
    borderWidth: 2,
  },
});
