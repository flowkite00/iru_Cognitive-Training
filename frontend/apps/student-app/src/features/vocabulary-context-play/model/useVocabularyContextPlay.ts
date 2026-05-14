import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  getPayloadLevels,
  optionalNumber,
  optionalString,
  requireArray,
  requireDifficultyLevel,
  requirePositiveNumber,
  requireRecord,
  requireString,
  toImageSource,
  toNullableProblemId,
  toPositiveSeconds,
} from '@/src/features/session-flow/model/backendPayload';
import { createResultTiming } from '@/src/features/session-flow/model/resultTiming';
import {
  getBackendTrainingGameLevels,
  saveAssignedTrainingGameResults,
  setActiveAttentionResultOrderNo,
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
const STT_LISTENING_TEXT = '음성을 듣는 중이에요...';
const STT_DONE_TEXT = '생각을 저장했어요.';
const STT_EMPTY_TEXT = '말을 인식하지 못했어요.';
const STT_PERMISSION_TEXT = '마이크 권한이 필요해요.';
const STT_UNAVAILABLE_TEXT = '이 기기에서 음성 인식을 사용할 수 없어요.';
const STT_ERROR_TEXT = '음성 인식을 실패했어요.';

type VocabularySession = {
  answerSeconds: number;
  answerTimeMs: number;
  questions: VocabularyQuestion[];
  sttSeconds: number;
  sttTimeMs: number;
  totalTimeLimitMs: number;
};

type SttCompletionTarget = 'done' | 'next';

export type UseVocabularyContextPlayResult = {
  answerSecondsLeft: number;
  currentQuestion: VocabularyQuestion | null;
  isPaused: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  pauseGame: () => void;
  phase: VocabularyContextPhase;
  remainingCount: number;
  selectedOptionId: string | null;
  resumeGame: () => void;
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
  const [isPaused, setIsPaused] = useState(false);
  const [, setResponses] = useState<VocabularyResponse[]>([]);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);
  const questionStartedAtRef = useRef<number | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const pauseStartedAtRef = useRef<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isFinishingSttRef = useRef(false);
  const phaseRef = useRef<VocabularyContextPhase>('intro');
  const sttTranscriptRef = useRef(EMPTY_STT_TRANSCRIPT);
  const sttFinalTranscriptRef = useRef(EMPTY_STT_TRANSCRIPT);
  const sttPartialTranscriptRef = useRef(EMPTY_STT_TRANSCRIPT);
  const sttCompletionTargetRef = useRef<SttCompletionTarget | null>(null);

  const currentQuestion = session.questions[currentIndex] ?? null;
  const totalCount = session.questions.length;
  const remainingCount = phase === 'done' ? 0 : Math.max(totalCount - currentIndex, 0);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    const activeOrderNo =
      currentQuestion && !isPaused && (phase === 'question' || phase === 'stt')
        ? currentIndex + 1
        : null;

    setActiveAttentionResultOrderNo('language', activeOrderNo);

    return () => setActiveAttentionResultOrderNo('language', null);
  }, [currentIndex, currentQuestion, isPaused, phase]);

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
      sttFinalTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
      sttPartialTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
      sttCompletionTargetRef.current = null;
      isFinishingSttRef.current = false;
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
    setIsPaused(false);
    setAnswerSecondsLeft(session.answerSeconds);
    sttCompletionTargetRef.current = null;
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
    sttFinalTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
    sttPartialTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
    sttCompletionTargetRef.current = null;
    setSttTranscript(EMPTY_STT_TRANSCRIPT);
    setSttStatusText(STT_LISTENING_TEXT);
    isFinishingSttRef.current = false;
    const startedAt = Date.now();
    gameStartedAtRef.current = startedAt;
    questionStartedAtRef.current = startedAt;
    pauseStartedAtRef.current = null;
    setPhase('question');
  };

  const selectOption = (optionId: string) => {
    if (isPaused || phase !== 'question') {
      return;
    }

    goToStt(optionId);
  };

  const finishSttStep = useCallback(async () => {
    if (isPaused || phase !== 'stt' || isFinishingSttRef.current) {
      return;
    }

    sttCompletionTargetRef.current = 'next';
    isFinishingSttRef.current = true;
    clearTimer();
    await stopSpeechRecognition().catch(() => undefined);

    if (phaseRef.current !== 'stt') {
      return;
    }

    appendResponse(sttTranscriptRef.current);

    if ((sttCompletionTargetRef.current as SttCompletionTarget | null) === 'done') {
      setPhase('done');
      return;
    }

    moveToNextQuestion();
  }, [appendResponse, clearTimer, isPaused, moveToNextQuestion, phase]);

  const finishSessionFromSttDueToTime = useCallback(async () => {
    if (phaseRef.current !== 'stt') {
      return;
    }

    sttCompletionTargetRef.current = 'done';

    if (isFinishingSttRef.current) {
      return;
    }

    isFinishingSttRef.current = true;
    clearTimer();
    await stopSpeechRecognition().catch(() => undefined);

    if (phaseRef.current !== 'stt') {
      return;
    }

    appendResponse(sttTranscriptRef.current);
    setPhase('done');
  }, [appendResponse, clearTimer]);

  const finishSessionDueToTime = useCallback(() => {
    if (isPaused || phase === 'intro' || phase === 'done') {
      return;
    }

    if (phase === 'stt') {
      void finishSessionFromSttDueToTime();
      return;
    }

    clearTimer();
    isFinishingSttRef.current = true;
    void cancelSpeechRecognition().catch(() => undefined);
    appendResponse(EMPTY_STT_TRANSCRIPT);
    setPhase('done');
  }, [appendResponse, clearTimer, finishSessionFromSttDueToTime, isPaused, phase]);

  const pauseGame = useCallback(() => {
    if (isPaused || phase === 'intro' || phase === 'done') {
      return;
    }

    clearTimer();
    void cancelSpeechRecognition().catch(() => undefined);
    pauseStartedAtRef.current = Date.now();
    setIsPaused(true);
  }, [clearTimer, isPaused, phase]);

  const resumeGame = useCallback(() => {
    if (phase === 'intro' || phase === 'done') {
      return;
    }

    const pauseStartedAt = pauseStartedAtRef.current;
    if (pauseStartedAt !== null) {
      const pauseDurationMs = Date.now() - pauseStartedAt;
      if (questionStartedAtRef.current !== null) {
        questionStartedAtRef.current += pauseDurationMs;
      }
      if (gameStartedAtRef.current !== null) {
        gameStartedAtRef.current += pauseDurationMs;
      }
    }
    pauseStartedAtRef.current = null;
    setIsPaused(false);
  }, [phase]);

  useTotalTimeLimit({
    durationMs: session.totalTimeLimitMs,
    isRunning: !isPaused && phase !== 'intro' && phase !== 'done',
    onExpire: finishSessionDueToTime,
    preserveRemainingOnStop: true,
    resetKey: 'vocabulary-context-session',
  });

  useEffect(() => {
    clearTimer();

    if (isPaused) {
      return clearTimer;
    }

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
  }, [clearTimer, currentIndex, isPaused, phase]);

  useEffect(() => {
    if (!isPaused && phase === 'question' && answerSecondsLeft === 0) {
      const timeout = setTimeout(() => {
        goToStt(null);
      }, 0);

      return () => clearTimeout(timeout);
    }
  }, [answerSecondsLeft, goToStt, isPaused, phase]);

  useEffect(() => {
    if (!isPaused && phase === 'stt' && sttSecondsLeft === 0) {
      const timeout = setTimeout(() => {
        void finishSttStep();
      }, 0);

      return () => clearTimeout(timeout);
    }
  }, [finishSttStep, isPaused, phase, sttSecondsLeft]);

  useEffect(() => {
    if (phase === 'done') {
      saveAssignedTrainingGameResults('language', resultHistoryRef.current);
    }
  }, [phase]);

  useEffect(() => {
    if (phase !== 'stt' || isPaused) {
      void cancelSpeechRecognition().catch(() => undefined);
      return undefined;
    }

    let isActive = true;
    let restartTimeout: ReturnType<typeof setTimeout> | null = null;
    const restartListening = () => {
      if (restartTimeout || !isActive || isFinishingSttRef.current || phaseRef.current !== 'stt') {
        return;
      }

      restartTimeout = setTimeout(() => {
        restartTimeout = null;

        if (!isActive || isFinishingSttRef.current || phaseRef.current !== 'stt') {
          return;
        }

        void startSpeechRecognition('ko-KR').catch((error) => {
          if (!isActive || sttTranscriptRef.current.length > 0) {
            return;
          }

          setSttStatusText(toSttStartErrorText(error));
        });
      }, 120);
    };
    const updateTranscript = (text: string, isFinal: boolean) => {
      if (!isActive) {
        return;
      }

      const nextTranscript = isFinal
        ? commitSttTranscript(sttFinalTranscriptRef, sttPartialTranscriptRef, text)
        : previewSttTranscript(sttFinalTranscriptRef.current, sttPartialTranscriptRef, text);

      sttTranscriptRef.current = nextTranscript;
      setSttTranscript(nextTranscript);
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

        if (error.code === 'NO_MATCH' || error.code === 'SPEECH_TIMEOUT') {
          restartListening();
        }
      },
      onPartialResult: (text) => updateTranscript(text, false),
      onResult: (text) => {
        updateTranscript(text, true);
        restartListening();
      },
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
      if (restartTimeout) {
        clearTimeout(restartTimeout);
      }
      unsubscribe();
      void cancelSpeechRecognition().catch(() => undefined);
    };
  }, [currentIndex, isPaused, phase]);

  const sttText = useMemo(() => {
    if (phase !== 'stt') {
      return '';
    }

    return sttTranscript || sttStatusText;
  }, [phase, sttStatusText, sttTranscript]);

  return {
    answerSecondsLeft,
    currentQuestion,
    isPaused,
    layoutTimer: {
      question: {
        durationMs: session.answerTimeMs,
        isRunning: !isPaused && phase === 'question',
        resetKey: `${currentIndex}-question`,
      },
      total: {
        durationMs: session.totalTimeLimitMs,
        isRunning: !isPaused && phase !== 'intro' && phase !== 'done',
        resetKey: 'vocabulary-context-session',
      },
    },
    pauseGame,
    phase,
    remainingCount,
    selectedOptionId,
    resumeGame,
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

function commitSttTranscript(
  finalTranscriptRef: { current: string },
  partialTranscriptRef: { current: string },
  text: string,
) {
  finalTranscriptRef.current = mergeSttTranscript(finalTranscriptRef.current, text);
  partialTranscriptRef.current = EMPTY_STT_TRANSCRIPT;

  return finalTranscriptRef.current;
}

function previewSttTranscript(
  finalTranscript: string,
  partialTranscriptRef: { current: string },
  text: string,
) {
  partialTranscriptRef.current = text;

  return mergeSttTranscript(finalTranscript, text);
}

function mergeSttTranscript(currentText: string, nextText: string) {
  if (!nextText) {
    return currentText;
  }

  if (!currentText || nextText.startsWith(currentText)) {
    return nextText;
  }

  if (currentText.endsWith(nextText)) {
    return currentText;
  }

  if (isLikelyCorrection(currentText, nextText)) {
    return nextText.length >= currentText.length ? nextText : currentText;
  }

  const overlapLength = findTextOverlapLength(currentText, nextText);

  if (overlapLength > 0) {
    return `${currentText}${nextText.slice(overlapLength)}`;
  }

  return `${currentText} ${nextText}`;
}

function isLikelyCorrection(currentText: string, nextText: string) {
  const commonPrefixLength = findCommonPrefixLength(currentText, nextText);
  const shorterLength = Math.min(currentText.length, nextText.length);

  return shorterLength >= 6 && commonPrefixLength / shorterLength >= 0.6;
}

function findCommonPrefixLength(left: string, right: string) {
  const maxLength = Math.min(left.length, right.length);

  for (let index = 0; index < maxLength; index += 1) {
    if (left[index] !== right[index]) {
      return index;
    }
  }

  return maxLength;
}

function findTextOverlapLength(currentText: string, nextText: string) {
  const maxLength = Math.min(currentText.length, nextText.length);

  for (let length = maxLength; length >= 3; length -= 1) {
    if (currentText.slice(-length) === nextText.slice(0, length)) {
      return length;
    }
  }

  return 0;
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
    const expectedChoiceCount = optionalNumber(payload, 'choiceCount');

    return questions.map((question, index) =>
      toVocabularyQuestion(
        question,
        difficultyLevel,
        expectedChoiceCount,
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
  expectedChoiceCount: number | undefined,
  context: string,
): VocabularyQuestion {
  const backendQuestion = requireRecord(question, context);
  const contextImageUrl = optionalString(backendQuestion, 'contextImageUrl') ?? '';
  const options = readBackendTextChoiceOptions(
    backendQuestion.options,
    `${context}.options`,
    { expectedChoiceCount },
  );
  const answerOption = requireAnswerTextChoiceOption(options, `${context}.options`);

  return {
    answerId: answerOption.id,
    contextImage: contextImageUrl
      ? toImageSource(contextImageUrl, `${context}.contextImageUrl`)
      : undefined,
    contextImageUrl,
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
