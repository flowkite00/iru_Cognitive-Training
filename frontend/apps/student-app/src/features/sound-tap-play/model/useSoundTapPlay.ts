import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { createSoundTapTrials, defaultSoundTapConfig } from './mockTrials';
import type { SoundTapPhase, SoundTapTrial, SoundTapTrialResult } from './types';

const TRANSITION_MS = 450;
const TARGET_POSITION_MIN = 12;
const TARGET_POSITION_MAX = 68;

type TargetPosition = {
  left: `${number}%`;
  top: `${number}%`;
};

export type SoundTapSummary = {
  correctCount: number;
  omissionCount: number;
  prematureCount: number;
  falseAlarmCount: number;
  meanReactionTimeMs: number | null;
};

export type UseSoundTapPlayResult = {
  currentTrial: SoundTapTrial | null;
  phase: SoundTapPhase;
  remainingCount: number;
  responseTimeMs: number;
  targetPosition: TargetPosition;
  isGoSignal: boolean;
  summary: SoundTapSummary;
  startGame: () => void;
  handleTap: () => void;
};

const randomPercent = () =>
  `${Math.floor(Math.random() * (TARGET_POSITION_MAX - TARGET_POSITION_MIN + 1)) + TARGET_POSITION_MIN}%` as const;

const createTargetPosition = (): TargetPosition => ({
  left: randomPercent(),
  top: randomPercent(),
});

const playSignal = (go: boolean) => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const AudioContextCtor = window.AudioContext ?? window.webkitAudioContext;

    if (AudioContextCtor) {
      const audioContext = new AudioContextCtor();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.value = go ? 880 : 260;
      gain.gain.value = 0.08;
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.18);
    }
    return;
  }

  Haptics.impactAsync(go ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Soft);
};

const createSummary = (results: SoundTapTrialResult[]): SoundTapSummary => {
  const goHitResults = results.filter((result) => result.go && result.reactionTimeMs !== null && result.correct);
  const meanReactionTimeMs =
    goHitResults.length > 0
      ? Math.round(
          goHitResults.reduce((sum, result) => sum + (result.reactionTimeMs ?? 0), 0) / goHitResults.length,
        )
      : null;

  return {
    correctCount: results.filter((result) => result.correct).length,
    omissionCount: results.filter((result) => result.errorType === 'omission').length,
    prematureCount: results.filter((result) => result.errorType === 'premature').length,
    falseAlarmCount: results.filter((result) => result.errorType === 'false_alarm').length,
    meanReactionTimeMs,
  };
};

export function useSoundTapPlay(): UseSoundTapPlayResult {
  const [phase, setPhase] = useState<SoundTapPhase>('intro');
  const [trials, setTrials] = useState<SoundTapTrial[]>(() => createSoundTapTrials());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [targetPosition, setTargetPosition] = useState<TargetPosition>(() => createTargetPosition());
  const [results, setResults] = useState<SoundTapTrialResult[]>([]);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const signalStartedAtRef = useRef<number | null>(null);
  const hasRespondedRef = useRef(false);

  const currentTrial = trials[currentIndex] ?? null;
  const remainingCount = phase === 'done' ? 0 : Math.max(trials.length - currentIndex, 0);

  const clearScheduledStep = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const appendResult = (result: SoundTapTrialResult) => {
    setResults((prevResults) => [...prevResults, result]);
  };

  const moveToNextTrial = () => {
    setCurrentIndex((prevIndex) => {
      const nextIndex = prevIndex + 1;

      if (nextIndex >= trials.length) {
        setPhase('done');
        return prevIndex;
      }

      setTargetPosition(createTargetPosition());
      setPhase('waiting');
      return nextIndex;
    });
  };

  const completeTrial = (result: SoundTapTrialResult) => {
    if (hasRespondedRef.current) {
      return;
    }

    hasRespondedRef.current = true;
    appendResult(result);
    clearScheduledStep();
    setPhase('transition');
  };

  const startGame = () => {
    clearScheduledStep();
    setTrials(createSoundTapTrials(defaultSoundTapConfig));
    setCurrentIndex(0);
    setResults([]);
    setTargetPosition(createTargetPosition());
    hasRespondedRef.current = false;
    signalStartedAtRef.current = null;
    setPhase('waiting');
  };

  const handleTap = () => {
    if (!currentTrial || phase === 'intro' || phase === 'done' || phase === 'transition') {
      return;
    }

    if (phase === 'waiting') {
      completeTrial({
        order: currentTrial.order,
        go: currentTrial.go,
        correct: false,
        reactionTimeMs: null,
        errorType: 'premature',
      });
      return;
    }

    const reactionTimeMs =
      signalStartedAtRef.current === null ? null : Math.max(0, Math.round(performance.now() - signalStartedAtRef.current));

    completeTrial({
      order: currentTrial.order,
      go: currentTrial.go,
      correct: currentTrial.go,
      reactionTimeMs,
      errorType: currentTrial.go ? 'none' : 'false_alarm',
    });
  };

  useEffect(() => {
    clearScheduledStep();

    if (!currentTrial) {
      if (phase !== 'intro') {
        setPhase('done');
      }
      return clearScheduledStep;
    }

    if (phase === 'waiting') {
      hasRespondedRef.current = false;
      signalStartedAtRef.current = null;
      timeoutRef.current = setTimeout(() => {
        signalStartedAtRef.current = performance.now();
        playSignal(currentTrial.go);
        setPhase('signal');
      }, currentTrial.jitterMs);
    }

    if (phase === 'signal') {
      timeoutRef.current = setTimeout(() => {
        completeTrial({
          order: currentTrial.order,
          go: currentTrial.go,
          correct: !currentTrial.go,
          reactionTimeMs: null,
          errorType: currentTrial.go ? 'omission' : 'none',
        });
      }, defaultSoundTapConfig.responseTimeMs);
    }

    if (phase === 'transition') {
      timeoutRef.current = setTimeout(moveToNextTrial, TRANSITION_MS);
    }

    return clearScheduledStep;
  }, [currentTrial, phase]);

  const summary = useMemo(() => createSummary(results), [results]);

  return {
    currentTrial,
    phase,
    remainingCount,
    responseTimeMs: defaultSoundTapConfig.responseTimeMs,
    targetPosition,
    isGoSignal: currentTrial?.go ?? true,
    summary,
    startGame,
    handleTap,
  };
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}
