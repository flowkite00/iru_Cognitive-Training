import { useEffect, useMemo, useRef, useState } from 'react';

import { VOCABULARY_QUESTIONS } from './mockQuestions';
import type { VocabularyContextPhase, VocabularyQuestion, VocabularyResponse } from './types';

const ANSWER_SECONDS = 20;
const STT_SECONDS = 10;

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

  const currentQuestion = VOCABULARY_QUESTIONS[currentIndex] ?? null;
  const totalCount = VOCABULARY_QUESTIONS.length;
  const remainingCount = phase === 'done' ? 0 : Math.max(totalCount - currentIndex, 0);

  const clearTimer = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const goToStt = (optionId: string | null) => {
    clearTimer();
    setSelectedOptionId(optionId);
    setSttSecondsLeft(STT_SECONDS);
    setPhase('stt');
  };

  const appendResponse = (sttText: string) => {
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
  };

  const moveToNextQuestion = () => {
    setCurrentIndex((prevIndex) => {
      const nextIndex = prevIndex + 1;

      if (nextIndex >= totalCount) {
        setPhase('done');
        return prevIndex;
      }

      setSelectedOptionId(null);
      setAnswerSecondsLeft(ANSWER_SECONDS);
      setPhase('question');
      return nextIndex;
    });
  };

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

    appendResponse('더미 STT 응답');
    moveToNextQuestion();
  };

  useEffect(() => {
    clearTimer();

    if (phase === 'question') {
      intervalRef.current = setInterval(() => {
        setAnswerSecondsLeft((prevSeconds) => {
          if (prevSeconds <= 1) {
            goToStt(null);
            return 0;
          }

          return prevSeconds - 1;
        });
      }, 1000);
    }

    if (phase === 'stt') {
      intervalRef.current = setInterval(() => {
        setSttSecondsLeft((prevSeconds) => {
          if (prevSeconds <= 1) {
            appendResponse('더미 STT 응답');
            moveToNextQuestion();
            return 0;
          }

          return prevSeconds - 1;
        });
      }, 1000);
    }

    return clearTimer;
  }, [phase, currentIndex, selectedOptionId, answerSecondsLeft]);

  const sttText = useMemo(() => {
    if (phase !== 'stt') {
      return '';
    }

    return sttSecondsLeft > 0 ? '음성을 듣는 중이에요...' : '생각을 저장했어요.';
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

