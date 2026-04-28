import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, type ImageSourcePropType } from 'react-native';

import candyFluffImage from '@/assets/images/n-back/candy-fluff.png';
import churrosImage from '@/assets/images/n-back/churros.png';
import popcornImage from '@/assets/images/n-back/popcorn.png';
import storeImage from '@/assets/images/n-back/store.png';

import { buildNBackTrialResult, mockNBackSession } from './mockTrials';
import type { NBackPhase, NBackTrialResult } from './types';

const BLANK_DURATION_MS = 1000;

const SNACK_IMAGES: ImageSourcePropType[] = [
  candyFluffImage,
  churrosImage,
  popcornImage,
];

export type UseNBackPlayResult = {
  currentSnack: ImageSourcePropType | null;
  hasSubmittedResponse: boolean;
  introSnackImages: readonly ImageSourcePropType[];
  isSessionComplete: boolean;
  phase: NBackPhase;
  recordResponse: () => void;
  remainingQuestionCount: number;
  snackScale: Animated.Value;
  startGame: () => void;
  storeImage: ImageSourcePropType;
};

export function useNBackPlay(): UseNBackPlayResult {
  const session = mockNBackSession;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [phase, setPhase] = useState<NBackPhase>('intro');
  const [currentResult, setCurrentResult] = useState<NBackTrialResult | null>(null);
  const resultHistoryRef = useRef<NBackTrialResult[]>([]);
  const currentResultRef = useRef<NBackTrialResult | null>(null);
  const shownAtRef = useRef<number | null>(null);
  const [snackScale] = useState(() => new Animated.Value(2));

  const currentTrial = session.problems[currentIndex] ?? null;
  const currentSnack = currentTrial ? SNACK_IMAGES[currentTrial.assetIndex] ?? null : null;
  const hasSubmittedResponse = currentResult !== null;
  const isSessionComplete = phase === 'finished';
  const remainingQuestionCount = isSessionComplete
    ? 0
    : Math.max(session.problemCount - currentIndex, 0);

  const commitTrialResult = useCallback((trialResult: NBackTrialResult) => {
    currentResultRef.current = trialResult;
    setCurrentResult(trialResult);
    resultHistoryRef.current.push(trialResult);
  }, []);

  useEffect(() => {
    if (phase === 'intro' || phase === 'finished' || !currentTrial) {
      return;
    }

    if (phase === 'show') {
      shownAtRef.current = Date.now();

      const showTimer = setTimeout(() => {
        if (!currentResultRef.current) {
          const trialResult = buildNBackTrialResult({
            reactionTimeMs: null,
            response: false,
            sessionId: session.session_id,
            trial: currentTrial,
            trialIndex: currentIndex,
          });

          commitTrialResult(trialResult);
        }

        setPhase('blank');
      }, session.answerTimeMs);

      return () => clearTimeout(showTimer);
    }

    const blankTimer = setTimeout(() => {
      if (currentIndex >= session.problemCount - 1) {
        setPhase('finished');
        return;
      }

      setCurrentIndex((prev) => prev + 1);
      setCurrentResult(null);
      currentResultRef.current = null;
      setPhase('show');
    }, BLANK_DURATION_MS);

    return () => clearTimeout(blankTimer);
  }, [
    currentIndex,
    currentResult,
    currentTrial,
    commitTrialResult,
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

    console.warn('N-Back mock submission payload', resultHistoryRef.current);
  }, [phase]);

  const recordResponse = () => {
    if (phase !== 'show' || currentResultRef.current || !currentTrial) {
      return;
    }

    const startedAt = shownAtRef.current ?? Date.now();
    const reactionTimeMs = Date.now() - startedAt;
    const trialResult = buildNBackTrialResult({
      reactionTimeMs,
      response: true,
      sessionId: session.session_id,
      trial: currentTrial,
      trialIndex: currentIndex,
    });

    commitTrialResult(trialResult);
  };

  const startGame = () => {
    setCurrentIndex(0);
    setCurrentResult(null);
    currentResultRef.current = null;
    resultHistoryRef.current = [];
    shownAtRef.current = null;
    setPhase('show');
  };

  return {
    currentSnack,
    hasSubmittedResponse,
    introSnackImages: SNACK_IMAGES,
    isSessionComplete,
    phase,
    recordResponse,
    remainingQuestionCount,
    snackScale,
    startGame,
    storeImage,
  };
}
