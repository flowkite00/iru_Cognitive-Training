import { useEffect, useMemo, useRef, useState } from 'react';

import { mockTrials } from './mockTrials';
import type { GoNoGoPhase, GoNoGoTrial } from './types';

const FIXATION_MS = 500;
const STIMULUS_MS = 900;
const FEEDBACK_MS = 350;

type FeedbackTone = 'correct' | 'wrong' | null;

export type UseGoNoGoPlayResult = {
  currentTrial: GoNoGoTrial | null;
  feedbackTone: FeedbackTone;
  feedbackText: string;
  phase: GoNoGoPhase;
  remainingCount: number;
  startGame: () => void;
  stimulusLabel: string;
  handleStimulusPress: () => void;
};

const FEEDBACK_MESSAGE = {
  goSuccess: '\uC88B\uC544\uC694! GO\uB97C \uC798 \uB20C\uB800\uC5B4\uC694.',
  noGoFail: '\uC774\uBC88\uC5D0\uB294 NO GO\uB77C\uC11C \uAE30\uB2E4\uB824\uC57C \uD588\uC5B4\uC694.',
  goFail: 'GO\uAC00 \uB098\uC624\uBA74 \uD654\uBA74\uC744 \uB20C\uB7EC\uC57C \uD574\uC694.',
  noGoSuccess: '\uC88B\uC544\uC694! \uC798 \uCC38\uACE0 \uAE30\uB2E4\uB838\uC5B4\uC694.',
} as const;

export function useGoNoGoPlay(): UseGoNoGoPlayResult {
  const [phase, setPhase] = useState<GoNoGoPhase>('intro');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [feedbackTone, setFeedbackTone] = useState<FeedbackTone>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentTrial = mockTrials[currentIndex] ?? null;
  const remainingCount = phase === 'done' ? 0 : Math.max(mockTrials.length - currentIndex, 0);

  const clearScheduledStep = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const showFeedback = (tone: FeedbackTone, text: string) => {
    clearScheduledStep();
    setFeedbackTone(tone);
    setFeedbackText(text);
    setPhase('feedback');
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
    setFeedbackTone(null);
    setFeedbackText('');
    setPhase('fixation');
  };

  const handleStimulusPress = () => {
    if (phase !== 'stimulus' || !currentTrial) {
      return;
    }

    if (currentTrial.stimulusType === 'GO') {
      showFeedback('correct', FEEDBACK_MESSAGE.goSuccess);
      return;
    }

    showFeedback('wrong', FEEDBACK_MESSAGE.noGoFail);
  };

  useEffect(() => {
    clearScheduledStep();

    if (phase === 'fixation') {
      timeoutRef.current = setTimeout(() => {
        setFeedbackTone(null);
        setFeedbackText('');
        setPhase('stimulus');
      }, FIXATION_MS);
    }

    if (phase === 'stimulus') {
      timeoutRef.current = setTimeout(() => {
        if (!currentTrial) {
          setPhase('done');
          return;
        }

        if (currentTrial.stimulusType === 'GO') {
          showFeedback('wrong', FEEDBACK_MESSAGE.goFail);
          return;
        }

        showFeedback('correct', FEEDBACK_MESSAGE.noGoSuccess);
      }, STIMULUS_MS);
    }

    if (phase === 'feedback') {
      timeoutRef.current = setTimeout(() => {
        moveToNextTrial();
      }, FEEDBACK_MS);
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
    feedbackText,
    feedbackTone,
    phase,
    remainingCount,
    startGame,
    stimulusLabel,
    handleStimulusPress,
  };
}
