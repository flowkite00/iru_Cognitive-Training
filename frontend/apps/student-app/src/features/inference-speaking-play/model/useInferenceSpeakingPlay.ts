import { useCallback, useEffect, useRef, useState } from 'react';

import { INFERENCE_QUESTIONS } from './mockQuestions';
import type { InferenceQuestion, InferenceResponse, InferenceSpeakingPhase } from './types';

const DEMO_QUESTION_COUNT = 2;
const QUESTION_SECONDS = 10;

export type UseInferenceSpeakingPlayResult = {
  currentQuestion: InferenceQuestion | null;
  phase: InferenceSpeakingPhase;
  remainingCount: number;
  secondsLeft: number;
  selectedOptionId: string | null;
  totalCount: number;
  startGame: () => void;
  selectOption: (optionId: string) => void;
};

export function useInferenceSpeakingPlay(): UseInferenceSpeakingPlayResult {
  const [phase, setPhase] = useState<InferenceSpeakingPhase>('intro');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(QUESTION_SECONDS);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [responses, setResponses] = useState<InferenceResponse[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const sessionQuestions = INFERENCE_QUESTIONS.slice(0, DEMO_QUESTION_COUNT);
  const currentQuestion = sessionQuestions[currentIndex] ?? null;
  const totalCount = sessionQuestions.length;
  const remainingCount = phase === 'done' ? 0 : Math.max(totalCount - currentIndex, 0);

  const clearTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const moveToNextQuestion = useCallback((optionId: string | null) => {
    if (currentQuestion) {
      setResponses((prevResponses) => [
        ...prevResponses,
        {
          questionId: currentQuestion.id,
          selectedOptionId: optionId,
          secondsRemaining: secondsLeft,
        },
      ]);
    }

    const nextIndex = currentIndex + 1;

    if (nextIndex >= totalCount) {
      setPhase('done');
    } else {
      setSelectedOptionId(null);
      setSecondsLeft(QUESTION_SECONDS);
      setCurrentIndex(nextIndex);
      setPhase('question');
    }
  }, [currentIndex, currentQuestion, secondsLeft, totalCount]);

  const startGame = () => {
    clearTimer();
    setCurrentIndex(0);
    setSecondsLeft(QUESTION_SECONDS);
    setSelectedOptionId(null);
    setResponses([]);
    setPhase('question');
  };

  const selectOption = (optionId: string) => {
    if (phase !== 'question') {
      return;
    }

    clearTimer();
    setSelectedOptionId(optionId);
    moveToNextQuestion(optionId);
  };

  useEffect(() => {
    clearTimer();

    if (phase === 'question') {
      intervalRef.current = setInterval(() => {
        setSecondsLeft((prevSeconds) => Math.max(prevSeconds - 1, 0));
      }, 1000);
    }

    return clearTimer;
  }, [clearTimer, currentIndex, phase]);

  useEffect(() => {
    if (phase === 'question' && secondsLeft === 0) {
      clearTimer();
      moveToNextQuestion(null);
    }
  }, [clearTimer, moveToNextQuestion, phase, secondsLeft]);

  return {
    currentQuestion,
    phase,
    remainingCount,
    secondsLeft,
    selectedOptionId,
    totalCount,
    startGame,
    selectOption,
  };
}

