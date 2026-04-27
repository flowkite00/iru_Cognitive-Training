import { useEffect, useMemo, useRef, useState } from 'react';

import { mockTrials } from './mockTrials';
import type { GoNoGoPhase, GoNoGoTrial } from './types';

const FIXATION_MS = 500;
const STIMULUS_MS = 900;

export type UseGoNoGoPlayResult = {
  currentTrial: GoNoGoTrial | null;
  phase: GoNoGoPhase;
  remainingCount: number;
  startGame: () => void;
  stimulusLabel: string;
  handleStimulusPress: () => void;
};

export function useGoNoGoPlay(): UseGoNoGoPlayResult {
  const [phase, setPhase] = useState<GoNoGoPhase>('intro');
  const [currentIndex, setCurrentIndex] = useState(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentTrial = mockTrials[currentIndex] ?? null;
  const remainingCount = phase === 'done' ? 0 : Math.max(mockTrials.length - currentIndex, 0);

  const clearScheduledStep = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const moveToNextTrial = () => {
    setCurrentIndex((prevIndex) => {
      const nextIndex = prevIndex + 1;

      if (nextIndex >= mockTrials.length) {
        setPhase('done');
        return prevIndex;
      }

      setPhase('fixation');
      return nextIndex;
    });
  };

  const startGame = () => {
    clearScheduledStep();
    setCurrentIndex(0);
    setPhase('fixation');
  };

  const handleStimulusPress = () => {
    if (phase !== 'stimulus' || !currentTrial) {
      return;
    }

    clearScheduledStep();
    moveToNextTrial();
  };

  useEffect(() => {
    clearScheduledStep();

    if (phase === 'fixation') {
      timeoutRef.current = setTimeout(() => {
        setPhase('stimulus');
      }, FIXATION_MS);
    }

    if (phase === 'stimulus') {
      timeoutRef.current = setTimeout(() => {
        if (!currentTrial) {
          setPhase('done');
          return;
        }

        moveToNextTrial();
      }, STIMULUS_MS);
    }

    return clearScheduledStep;
  }, [currentTrial, phase]);

  const stimulusLabel = useMemo(() => {
    if (!currentTrial) {
      return '';
    }

    return currentTrial.stimulusType === 'GO' ? 'GO' : 'NO GO';
  }, [currentTrial]);

  return {
    currentTrial,
    phase,
    remainingCount,
    startGame,
    stimulusLabel,
    handleStimulusPress,
  };
}
