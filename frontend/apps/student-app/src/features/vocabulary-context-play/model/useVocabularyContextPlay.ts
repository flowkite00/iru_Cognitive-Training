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
import {
  cancelSpeechRecognition,
  startSpeechRecognition,
  stopSpeechRecognition,
  subscribeSpeechRecognition,
  type SpeechRecognitionError,
} from '@/src/shared/speech';

import type { VocabularyContextPhase, VocabularyQuestion, VocabularyResponse } from './types';

const EMPTY_STT_TRANSCRIPT = '';
const STT_LISTENING_TEXT = '\uC74C\uC131\uC744 \uB4E3\uB294 \uC911\uC774\uC5D0\uC694...';
const STT_DONE_TEXT = '\uC0DD\uAC01\uC744 \uC800\uC7A5\uD588\uC5B4\uC694.';
const STT_EMPTY_TEXT = '\uB9D0\uC744 \uC778\uC2DD\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694.';
const STT_PERMISSION_TEXT = '\uB9C8\uC774\uD06C \uAD8C\uD55C\uC774 \uD544\uC694\uD574\uC694.';
const STT_UNAVAILABLE_TEXT = '\uC774 \uAE30\uAE30\uC5D0\uC11C \uC74C\uC131 \uC778\uC2DD\uC744 \uC0AC\uC6A9\uD560 \uC218 \uC5C6\uC5B4\uC694.';
const STT_ERROR_TEXT = '\uC74C\uC131 \uC778\uC2DD\uC744 \uC2E4\uD328\uD588\uC5B4\uC694.';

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
  sttDebugText: string;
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
  const [sttTranscript, setSttTranscript] = useState(EMPTY_STT_TRANSCRIPT);
  const [sttStatusText, setSttStatusText] = useState(STT_LISTENING_TEXT);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [, setResponses] = useState<VocabularyResponse[]>([]);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);
  const questionStartedAtRef = useRef<number | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sttTranscriptRef = useRef(EMPTY_STT_TRANSCRIPT);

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
      sttTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
      setSttTranscript(EMPTY_STT_TRANSCRIPT);
      setSttStatusText(STT_LISTENING_TEXT);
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
    sttTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
    setSttTranscript(EMPTY_STT_TRANSCRIPT);
    setSttStatusText(STT_LISTENING_TEXT);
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

  const finishSttStep = useCallback(() => {
    if (phase !== 'stt') {
      return;
    }

    void stopSpeechRecognition().catch(() => undefined);
    appendResponse(sttTranscriptRef.current);
    moveToNextQuestion();
  }, [appendResponse, moveToNextQuestion, phase]);

  const finishSessionDueToTime = useCallback(() => {
    if (phase === 'intro' || phase === 'done') {
      return;
    }

    clearTimer();
    void cancelSpeechRecognition().catch(() => undefined);
    appendResponse(phase === 'stt' ? sttTranscriptRef.current : EMPTY_STT_TRANSCRIPT);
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
        void stopSpeechRecognition().catch(() => undefined);
        appendResponse(sttTranscriptRef.current);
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

  useEffect(() => {
    if (phase !== 'stt') {
      void cancelSpeechRecognition().catch(() => undefined);
      return undefined;
    }

    let isActive = true;
    const updateTranscript = (text: string) => {
      if (!isActive) {
        return;
      }

      sttTranscriptRef.current = text;
      setSttTranscript(text);
      setSttStatusText(STT_DONE_TEXT);
    };
    const unsubscribe = subscribeSpeechRecognition({
      onEnd: () => {
        if (isActive && sttTranscriptRef.current.length === 0) {
          setSttStatusText(STT_EMPTY_TEXT);
        }
      },
      onError: (error) => {
        if (isActive && sttTranscriptRef.current.length === 0) {
          setSttStatusText(toSttErrorText(error));
        }
      },
      onPartialResult: updateTranscript,
      onResult: updateTranscript,
      onStart: () => {
        if (isActive && sttTranscriptRef.current.length === 0) {
          setSttStatusText(STT_LISTENING_TEXT);
        }
      },
    });

    void startSpeechRecognition('ko-KR').catch((error) => {
      if (!isActive || sttTranscriptRef.current.length > 0) {
        return;
      }

      setSttStatusText(toSttStartErrorText(error));
    });

    return () => {
      isActive = false;
      unsubscribe();
      void cancelSpeechRecognition().catch(() => undefined);
    };
  }, [currentIndex, phase]);

  const sttText = useMemo(() => {
    if (phase !== 'stt') {
      return '';
    }

    return sttTranscript || sttStatusText;
  }, [phase, sttStatusText, sttTranscript]);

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
    sttDebugText: sttTranscript,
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

function toSttErrorText(error: SpeechRecognitionError) {
  if (error.code === 'INSUFFICIENT_PERMISSIONS') {
    return STT_PERMISSION_TEXT;
  }

  if (error.code === 'NO_MATCH' || error.code === 'SPEECH_TIMEOUT') {
    return STT_EMPTY_TEXT;
  }

  if (
    error.code === 'NETWORK' ||
    error.code === 'NETWORK_TIMEOUT' ||
    error.code === 'SERVER'
  ) {
    return STT_UNAVAILABLE_TEXT;
  }

  return STT_ERROR_TEXT;
}

function toSttStartErrorText(error: unknown) {
  const message = error instanceof Error ? error.message : '';

  if (message.includes('permission')) {
    return STT_PERMISSION_TEXT;
  }

  if (message.includes('not available')) {
    return STT_UNAVAILABLE_TEXT;
  }

  return STT_ERROR_TEXT;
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
