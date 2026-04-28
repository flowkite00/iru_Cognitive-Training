import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { VOCABULARY_QUESTIONS } from './mockQuestions';
import type { VocabularyContextPhase, VocabularyQuestion, VocabularyResponse } from './types';

const DEMO_QUESTION_COUNT = 2;
const ANSWER_SECONDS = 8;
const STT_SECONDS = 4;
const MOCK_STT_RESPONSE = '\uC74C\uC131 STT \uC751\uB2F5';
const STT_LISTENING_TEXT = '\uC74C\uC131\uC744 \uB4E3\uB294 \uC911\uC774\uC5D0\uC694...';
const STT_DONE_TEXT = '\uC0DD\uAC01\uC744 \uC800\uC7A5\uD588\uC5B4\uC694.';

export type UseVocabularyContextPlayResult = {
  answerSecondsLeft: number;
  currentQuestion: VocabularyQuestion | null;
  phase: VocabularyContextPhase;
  remainingCount: number;
  selectedOptionId: string | null;
  sttSecondsLeft: number;
  sttText: string;
  totalCount: number;
  startGame: () => void;
  selectOption: (optionId: string) => void;
  finishSttStep: () => void;
};

export function useVocabularyContextPlay(): UseVocabularyContextPlayResult {
  const [phase, setPhase] = useState<VocabularyContextPhase>('intro');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answerSecondsLeft, setAnswerSecondsLeft] = useState(ANSWER_SECONDS);
  const [sttSecondsLeft, setSttSecondsLeft] = useState(STT_SECONDS);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [responses, setResponses] = useState<VocabularyResponse[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const sessionQuestions = VOCABULARY_QUESTIONS.slice(0, DEMO_QUESTION_COUNT);
  const currentQuestion = sessionQuestions[currentIndex] ?? null;
  const totalCount = sessionQuestions.length;
  const remainingCount = phase === 'done' ? 0 : Math.max(totalCount - currentIndex, 0);

  const clearTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const goToStt = useCallback(
    (optionId: string | null) => {
      clearTimer();
      setSelectedOptionId(optionId);
      setSttSecondsLeft(STT_SECONDS);
      setPhase('stt');
    },
    [clearTimer],
  );

  const appendResponse = useCallback(
    (sttText: string) => {
      if (!currentQuestion) {
        return;
      }

      setResponses((prevResponses) => [
        ...prevResponses,
        {
          questionId: currentQuestion.id,
          selectedOptionId,
          answerTimeRemaining: answerSecondsLeft,
          sttText,
        },
      ]);
    },
    [answerSecondsLeft, currentQuestion, selectedOptionId],
  );

  const moveToNextQuestion = useCallback(() => {
    const nextIndex = currentIndex + 1;

    if (nextIndex >= totalCount) {
      setPhase('done');
      return;
    }

    setSelectedOptionId(null);
    setAnswerSecondsLeft(ANSWER_SECONDS);
    setCurrentIndex(nextIndex);
    setPhase('question');
  }, [currentIndex, totalCount]);

  const startGame = () => {
    clearTimer();
    setCurrentIndex(0);
    setResponses([]);
    setSelectedOptionId(null);
    setAnswerSecondsLeft(ANSWER_SECONDS);
    setSttSecondsLeft(STT_SECONDS);
    setPhase('question');
  };

  const selectOption = (optionId: string) => {
    if (phase !== 'question') {
      return;
    }

    goToStt(optionId);
  };

  const finishSttStep = () => {
    if (phase !== 'stt') {
      return;
    }

    appendResponse(MOCK_STT_RESPONSE);
    moveToNextQuestion();
  };

  useEffect(() => {
    clearTimer();

    if (phase === 'question') {
      intervalRef.current = setInterval(() => {
        setAnswerSecondsLeft((prevSeconds) => Math.max(prevSeconds - 1, 0));
      }, 1000);
    }

    if (phase === 'stt') {
      intervalRef.current = setInterval(() => {
        setSttSecondsLeft((prevSeconds) => Math.max(prevSeconds - 1, 0));
      }, 1000);
    }

    return clearTimer;
  }, [clearTimer, currentIndex, phase]);

  useEffect(() => {
    if (phase === 'question' && answerSecondsLeft === 0) {
      goToStt(null);
    }
  }, [answerSecondsLeft, goToStt, phase]);

  useEffect(() => {
    if (phase === 'stt' && sttSecondsLeft === 0) {
      clearTimer();
      appendResponse(MOCK_STT_RESPONSE);
      moveToNextQuestion();
    }
  }, [appendResponse, clearTimer, moveToNextQuestion, phase, sttSecondsLeft]);

  const sttText = useMemo(() => {
    if (phase !== 'stt') {
      return '';
    }

    return sttSecondsLeft > 0 ? STT_LISTENING_TEXT : STT_DONE_TEXT;
  }, [phase, sttSecondsLeft]);

  return {
    answerSecondsLeft,
    currentQuestion,
    phase,
    remainingCount,
    selectedOptionId,
    sttSecondsLeft,
    sttText,
    totalCount,
    startGame,
    selectOption,
    finishSttStep,
  };
}
