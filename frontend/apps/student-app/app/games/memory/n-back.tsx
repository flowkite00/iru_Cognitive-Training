import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  ImageBackground,
  Pressable,
  StyleSheet,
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

export default function NBackScreen() {
  const session = mockNBackSession;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [phase, setPhase] = useState<'show' | 'blank' | 'finished'>('show');
  const [currentResult, setCurrentResult] = useState<NBackTrialResult | null>(null);
  const resultHistoryRef = useRef<NBackTrialResult[]>([]);
  const shownAtRef = useRef<number | null>(null);
  const snackScale = useRef(new Animated.Value(2)).current;

  const currentTrial = session.problems[currentIndex] ?? null;
  const currentSnack = currentTrial ? SNACK_IMAGES[currentTrial.assetIndex] : null;
  const hasSubmittedResponse = currentResult !== null;

  useEffect(() => {
    if (phase === 'finished' || !currentTrial) {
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

  return (
    <GameLayout activeGameId="n-back" areaId="memory">
      <ImageBackground
        imageStyle={styles.storeImage}
        resizeMode="contain"
        source={STORE_IMAGE}
        style={[styles.playAreaContent, SHOW_DEBUG_BORDERS && styles.debugPlayArea]}
      >
        <View style={[styles.overlay, SHOW_DEBUG_BORDERS && styles.debugOverlay]}>
          <View style={styles.instructionWrap}>
            <Animated.Text style={styles.instructionText}>이전 간식과 같으면 눌러요</Animated.Text>
          </View>

          <View style={[styles.snackStage, SHOW_DEBUG_BORDERS && styles.debugSnackStage]}>
            {phase === 'show' && currentSnack ? (
              <Pressable
                accessibilityHint="같은 간식이면 눌러주세요"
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
    </GameLayout>
  );
}

const styles = StyleSheet.create({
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
