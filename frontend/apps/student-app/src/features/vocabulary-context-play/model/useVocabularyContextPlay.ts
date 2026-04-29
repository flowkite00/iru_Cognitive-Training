import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  getPayloadLevels,
  optionalNumber,
  requireArray,
  requireDifficultyLevel,
  requirePositiveNumber,
  requireRecord,
  requireString,
  toNullableProblemId,
  toPositiveSeconds,
} from '@/src/features/session-flow/model/backendPayload';
import { createResultTiming } from '@/src/features/session-flow/model/resultTiming';
import {
  getBackendTrainingGameLevels,
  saveAssignedTrainingGameResults,
} from '@/src/features/session-flow/model/store';
import {
  readBackendTextChoiceOptions,
  requireAnswerTextChoiceOption,
} from '@/src/features/session-flow/model/textChoicePayload';
import { useTotalTimeLimit } from '@/src/features/session-flow/model/useTotalTimeLimit';
import type {
  GameLayoutTimerStatePair,
  GameProblemResult,
} from '@/src/features/session-flow/types';

import type { VocabularyContextPhase, VocabularyQuestion, VocabularyResponse } from './types';

const EMPTY_STT_TRANSCRIPT = '';
const STT_LISTENING_TEXT = '\uC74C\uC131\uC744 \uB4E3\uB294 \uC911\uC774\uC5D0\uC694...';
const STT_DONE_TEXT = '\uC0DD\uAC01\uC744 \uC800\uC7A5\uD588\uC5B4\uC694.';

type VocabularySession = {
  answerSeconds: number;
  answerTimeMs: number;
  questions: VocabularyQuestion[];
  sttSeconds: number;
  sttTimeMs: number;
  totalTimeLimitMs: number;
};

export type UseVocabularyContextPlayResult = {
  answerSecondsLeft: number;
  currentQuestion: VocabularyQuestion | null;
  layoutTimer: GameLayoutTimerStatePair;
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
  const session = useMemo(() => readBackendVocabularySession(), []);
  const [phase, setPhase] = useState<VocabularyContextPhase>('intro');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answerSecondsLeft, setAnswerSecondsLeft] = useState(session.answerSeconds);
  const [sttSecondsLeft, setSttSecondsLeft] = useState(session.sttSeconds);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [, setResponses] = useState<VocabularyResponse[]>([]);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);
  const questionStartedAtRef = useRef<number | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const currentQuestion = session.questions[currentIndex] ?? null;
  const totalCount = session.questions.length;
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
      setSttSecondsLeft(session.sttSeconds);
      setPhase('stt');
    },
    [clearTimer, session.sttSeconds],
  );

  const appendResponse = useCallback(
    (sttText: string) => {
      if (!currentQuestion) {
        return;
      }

      if (resultHistoryRef.current.some((result) => result.orderNo === currentIndex + 1)) {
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
      resultHistoryRef.current.push(
        toVocabularyProblemResult({
          answerSecondsLeft,
          gameStartedAt: gameStartedAtRef.current,
          question: currentQuestion,
          questionStartedAt: questionStartedAtRef.current,
          selectedOptionId,
          sttText,
          trialIndex: currentIndex,
        }),
      );
    },
    [answerSecondsLeft, currentIndex, currentQuestion, selectedOptionId],
  );

  const moveToNextQuestion = useCallback(() => {
    const nextIndex = currentIndex + 1;

    if (nextIndex >= totalCount) {
      setPhase('done');
      return;
    }

    setSelectedOptionId(null);
    setAnswerSecondsLeft(session.answerSeconds);
    questionStartedAtRef.current = Date.now();
    setCurrentIndex(nextIndex);
    setPhase('question');
  }, [currentIndex, session.answerSeconds, totalCount]);

  const startGame = () => {
    clearTimer();
    setCurrentIndex(0);
    setResponses([]);
    resultHistoryRef.current = [];
    saveAssignedTrainingGameResults('language', []);
    setSelectedOptionId(null);
    setAnswerSecondsLeft(session.answerSeconds);
    setSttSecondsLeft(session.sttSeconds);
    const startedAt = Date.now();
    gameStartedAtRef.current = startedAt;
    questionStartedAtRef.current = startedAt;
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

    appendResponse(EMPTY_STT_TRANSCRIPT);
    moveToNextQuestion();
  };

  const finishSessionDueToTime = useCallback(() => {
    if (phase === 'intro' || phase === 'done') {
      return;
    }

    clearTimer();
    appendResponse(EMPTY_STT_TRANSCRIPT);
    setPhase('done');
  }, [appendResponse, clearTimer, phase]);

  useTotalTimeLimit({
    durationMs: session.totalTimeLimitMs,
    isRunning: phase !== 'intro' && phase !== 'done',
    onExpire: finishSessionDueToTime,
    resetKey: 'vocabulary-context-session',
  });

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
      const timeout = setTimeout(() => {
        goToStt(null);
      }, 0);

      return () => clearTimeout(timeout);
    }
  }, [answerSecondsLeft, goToStt, phase]);

  useEffect(() => {
    if (phase === 'stt' && sttSecondsLeft === 0) {
      const timeout = setTimeout(() => {
        clearTimer();
        appendResponse(EMPTY_STT_TRANSCRIPT);
        moveToNextQuestion();
      }, 0);

      return () => clearTimeout(timeout);
    }
  }, [appendResponse, clearTimer, moveToNextQuestion, phase, sttSecondsLeft]);

  useEffect(() => {
    if (phase === 'done') {
      saveAssignedTrainingGameResults('language', resultHistoryRef.current);
    }
  }, [phase]);

  const sttText = useMemo(() => {
    if (phase !== 'stt') {
      return '';
    }

    return sttSecondsLeft > 0 ? STT_LISTENING_TEXT : STT_DONE_TEXT;
  }, [phase, sttSecondsLeft]);

  return {
    answerSecondsLeft,
    currentQuestion,
    layoutTimer: {
      question: {
        durationMs: session.answerTimeMs,
        isRunning: phase === 'question',
        resetKey: `${currentIndex}-question`,
      },
      total: {
        durationMs: session.totalTimeLimitMs,
        isRunning: phase !== 'intro' && phase !== 'done',
        resetKey: 'vocabulary-context-session',
      },
    },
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

function toVocabularyProblemResult({
  answerSecondsLeft,
  gameStartedAt,
  question,
  questionStartedAt,
  selectedOptionId,
  sttText,
  trialIndex,
}: {
  answerSecondsLeft: number;
  gameStartedAt: number | null;
  question: VocabularyQuestion;
  questionStartedAt: number | null;
  selectedOptionId: string | null;
  sttText: string;
  trialIndex: number;
}): GameProblemResult {
  const submittedAt = Date.now();
  const durationMs = submittedAt - (questionStartedAt ?? submittedAt);
  return {
    answerChangeCount: 0,
    durationMs,
    isCorrect: selectedOptionId === question.answerId,
    orderNo: trialIndex + 1,
    presentedPayload: JSON.stringify(question),
    problemId: toNullableProblemId(question.id),
    resultPayload: {
      answerId: question.answerId,
      answerTimeRemaining: answerSecondsLeft,
      difficultyLevel: question.level,
      questionId: question.id,
      selectedOptionId,
      sttText,
      targetWord: question.targetWord,
      trialIndex: trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: selectedOptionId ?? 'NONE',
    ...createResultTiming({
      gameStartedAt,
      submittedAt,
      trialStartedAt: questionStartedAt,
    }),
  };
}

function readBackendVocabularySession(): VocabularySession {
  const payloadLevels = getPayloadLevels(
    getBackendTrainingGameLevels('language'),
    'VOCABULARY_COMPREHENSION',
  );
  const parsedQuestions = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
    const context = `VOCABULARY_COMPREHENSION.levels[${levelIndex}].payload`;
    const questions = requireArray(payload.questions, `${context}.questions`);
    const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel;

    return questions.map((question, index) =>
      toVocabularyQuestion(
        question,
        difficultyLevel,
        `${context}.questions[${index}]`,
      ),
    );
  });

  if (parsedQuestions.length === 0) {
    throw new Error('VOCABULARY_COMPREHENSION: backend questions are empty.');
  }

  const firstPayload = payloadLevels[0].payload;
  const answerTimeMs = requirePositiveNumber(
    firstPayload,
    'answerTimeMs',
    'VOCABULARY_COMPREHENSION.levels[0].payload',
  );
  const sttTimeMs = requirePositiveNumber(
    firstPayload,
    'sttTimeMs',
    'VOCABULARY_COMPREHENSION.levels[0].payload',
  );
  const totalSessionTimeSeconds = optionalNumber(firstPayload, 'totalSessionTime');

  return {
    answerSeconds: toPositiveSeconds(answerTimeMs),
    answerTimeMs,
    questions: parsedQuestions,
    sttSeconds: toPositiveSeconds(sttTimeMs),
    sttTimeMs,
    totalTimeLimitMs:
      totalSessionTimeSeconds && totalSessionTimeSeconds > 0
        ? totalSessionTimeSeconds * 1000
        : parsedQuestions.length * (answerTimeMs + sttTimeMs),
  };
}

function toVocabularyQuestion(
  question: unknown,
  difficultyLevel: number,
  context: string,
): VocabularyQuestion {
  const backendQuestion = requireRecord(question, context);
  const options = readBackendTextChoiceOptions(backendQuestion.options, `${context}.options`);
  const answerOption = requireAnswerTextChoiceOption(options, `${context}.options`);

  return {
    answerId: answerOption.id,
    id: requireString(backendQuestion, 'questionId', context),
    level: readDifficultyLevel(difficultyLevel),
    options: options.map((option) => ({
      id: option.id,
      text: option.text,
    })),
    passage: requireString(backendQuestion, 'contextSentence', context),
    question: requireString(backendQuestion, 'question', context),
    targetWord: requireString(backendQuestion, 'targetWord', context),
  };
}

function readDifficultyLevel(value: unknown): VocabularyQuestion['level'] {
  return requireDifficultyLevel(
    value,
    [1, 2, 3] as const,
    'VOCABULARY_COMPREHENSION.difficultyLevel',
  );
}
