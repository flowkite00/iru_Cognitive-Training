import { type AudioPlayer } from 'expo-audio';
import { Image as ExpoImage } from 'expo-image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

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
  playAudioSourceWithCompletion,
  preloadAudioSources,
  stopAndRemoveAudioPlayer,
} from '@/src/shared/audio';
import {
  cancelSpeechRecognition,
  startSpeechRecognition,
  stopSpeechRecognition,
  subscribeSpeechRecognition,
  type SpeechRecognitionError,
} from '@/src/shared/speech';

import type { InferenceQuestion, InferenceResponse, InferenceSpeakingPhase } from './types';

const EMPTY_STT_TRANSCRIPT = '';
const DEFAULT_STT_TIME_MS = 10000;
const QUESTION_IMAGE_PREFETCH_TIMEOUT_MS = 5000;
const QUESTION_AUDIO_FALLBACK_MS = 12000;
const STT_LISTENING_TEXT = '음성을 듣는 중이에요...';
const STT_DONE_TEXT = '생각을 저장했어요.';
const STT_EMPTY_TEXT = '말을 인식하지 못했어요.';
const STT_PERMISSION_TEXT = '마이크 권한이 필요해요.';
const STT_UNAVAILABLE_TEXT = '이 기기에서 음성 인식을 사용할 수 없어요.';
const STT_ERROR_TEXT = '음성 인식을 실패했어요.';

type InferenceSession = {
  questionTimeMs: number;
  questionSeconds: number;
  questions: InferenceQuestion[];
  sttSeconds: number;
  sttTimeMs: number;
  totalTimeLimitMs: number;
};

type StartInferenceSpeakingGameOptions = {
  startPaused?: boolean;
};

type SttCompletionTarget = 'done' | 'next';

export type UseInferenceSpeakingPlayResult = {
  currentQuestion: InferenceQuestion | null;
  isPaused: boolean;
  isPreparingAssets: boolean;
  isQuestionReady: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  pauseGame: () => void;
  phase: InferenceSpeakingPhase;
  remainingCount: number;
  secondsLeft: number;
  selectedOptionId: string | null;
  resumeGame: () => void;
  skipGame: () => void;
  sttSecondsLeft: number;
  sttText: string;
  totalCount: number;
  startGame: (options?: StartInferenceSpeakingGameOptions) => void | Promise<void>;
  selectOption: (optionId: string) => void;
  finishSttStep: () => void;
};

export function useInferenceSpeakingPlay(): UseInferenceSpeakingPlayResult {
  const session = useMemo(() => readBackendInferenceSession(), []);
  const [phase, setPhase] = useState<InferenceSpeakingPhase>('intro');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(session.questionSeconds);
  const [sttSecondsLeft, setSttSecondsLeft] = useState(session.sttSeconds);
  const [sttTranscript, setSttTranscript] = useState(EMPTY_STT_TRANSCRIPT);
  const [sttStatusText, setSttStatusText] = useState(STT_LISTENING_TEXT);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [completedAudioQuestionId, setCompletedAudioQuestionId] = useState<string | null>(null);
  const [isPreparingAssets, setIsPreparingAssets] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [, setResponses] = useState<InferenceResponse[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const questionStartedAtRef = useRef<number | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const pauseStartedAtRef = useRef<number | null>(null);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);
  const isFinishingSttRef = useRef(false);
  const phaseRef = useRef<InferenceSpeakingPhase>('intro');
  const sttTranscriptRef = useRef(EMPTY_STT_TRANSCRIPT);
  const sttFinalTranscriptRef = useRef(EMPTY_STT_TRANSCRIPT);
  const sttPartialTranscriptRef = useRef(EMPTY_STT_TRANSCRIPT);
  const sttCompletionTargetRef = useRef<SttCompletionTarget | null>(null);
  const questionAudioPlayerRef = useRef<AudioPlayer | null>(null);
  const questionAudioCleanupRef = useRef<(() => void) | null>(null);
  const imagePreloadPromiseRef = useRef<Promise<void> | null>(null);
  const audioPreloadPromiseRef = useRef<Promise<boolean> | null>(null);

  const currentQuestion = session.questions[currentIndex] ?? null;
  const totalCount = session.questions.length;
  const remainingCount = phase === 'done' ? 0 : Math.max(totalCount - currentIndex, 0);
  const isQuestionReady =
    phase !== 'question' ||
    !currentQuestion?.audioUrl ||
    completedAudioQuestionId === currentQuestion.id;

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    if (phase !== 'question' || !currentQuestion) {
      return;
    }

    logInferenceCurrentBackendAudio(currentQuestion, currentIndex);
  }, [currentIndex, currentQuestion, phase]);

  useEffect(() => {
    setActiveAttentionResultOrderNo(
      'language',
      currentQuestion && !isPaused && (phase === 'question' || phase === 'stt')
        ? currentIndex + 1
        : null,
    );

    return () => setActiveAttentionResultOrderNo('language', null);
  }, [currentIndex, currentQuestion, isPaused, phase]);

  const clearTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const stopQuestionAudio = useCallback(() => {
    questionAudioCleanupRef.current?.();
    questionAudioCleanupRef.current = null;
    stopAndRemoveAudioPlayer(questionAudioPlayerRef.current);
    questionAudioPlayerRef.current = null;
  }, []);

  const markQuestionReady = useCallback(() => {
    if (!currentQuestion) {
      return;
    }

    setCompletedAudioQuestionId(currentQuestion.id);
    const startedAt = Date.now();
    questionStartedAtRef.current = startedAt;
    if (gameStartedAtRef.current === null) {
      gameStartedAtRef.current = startedAt;
    }
  }, [currentQuestion]);

  const preloadQuestionImages = useCallback(() => {
    if (imagePreloadPromiseRef.current) {
      return imagePreloadPromiseRef.current;
    }

    imagePreloadPromiseRef.current = prefetchInferenceQuestionImages(session.questions);

    return imagePreloadPromiseRef.current;
  }, [session.questions]);

  const preloadQuestionAudio = useCallback(() => {
    if (audioPreloadPromiseRef.current) {
      return audioPreloadPromiseRef.current;
    }

    audioPreloadPromiseRef.current = preloadAudioSources(
      session.questions
        .map((question) => question.audioUrl)
        .filter((audioUrl): audioUrl is string => audioUrl.length > 0),
      {
        warnLabel: 'inference speaking backend question audio',
      },
    );

    return audioPreloadPromiseRef.current;
  }, [session.questions]);

  useEffect(() => {
    if (phase === 'intro') {
      void preloadQuestionImages();
      void preloadQuestionAudio();
    }
  }, [phase, preloadQuestionAudio, preloadQuestionImages]);

  const appendResponse = useCallback((sttText: string) => {
    const isCurrentQuestionRecorded = resultHistoryRef.current.some(
      (result) => result.orderNo === currentIndex + 1,
    );

    if (currentQuestion && !isCurrentQuestionRecorded) {
      setResponses((prevResponses) => [
        ...prevResponses,
        {
          questionId: currentQuestion.id,
          selectedOptionId,
          secondsRemaining: secondsLeft,
          sttText,
        },
      ]);
      resultHistoryRef.current = [
        ...resultHistoryRef.current,
        toInferenceProblemResult({
          gameStartedAt: gameStartedAtRef.current,
          question: currentQuestion,
          questionStartedAt: questionStartedAtRef.current,
          secondsLeft,
          selectedOptionId,
          sttText,
          trialIndex: currentIndex,
        }),
      ];
    }
  }, [currentIndex, currentQuestion, secondsLeft, selectedOptionId]);

  const moveToNextQuestion = useCallback(() => {
    appendResponse(sttTranscriptRef.current);

    const nextIndex = currentIndex + 1;

    if (nextIndex >= totalCount) {
      setPhase('done');
    } else {
      setSelectedOptionId(null);
      setSecondsLeft(session.questionSeconds);
      setSttSecondsLeft(session.sttSeconds);
      setCompletedAudioQuestionId(null);
      sttTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
      sttFinalTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
      sttPartialTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
      sttCompletionTargetRef.current = null;
      isFinishingSttRef.current = false;
      setSttTranscript(EMPTY_STT_TRANSCRIPT);
      setSttStatusText(STT_LISTENING_TEXT);
      questionStartedAtRef.current = session.questions[nextIndex]?.audioUrl ? null : Date.now();
      setCurrentIndex(nextIndex);
      setPhase('question');
    }
  }, [appendResponse, currentIndex, session.questionSeconds, session.questions, session.sttSeconds, totalCount]);

  const goToStt = useCallback(
    (optionId: string | null) => {
      clearTimer();
      stopQuestionAudio();
      sttTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
      sttFinalTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
      sttPartialTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
      sttCompletionTargetRef.current = null;
      setSttTranscript(EMPTY_STT_TRANSCRIPT);
      setSttStatusText(STT_LISTENING_TEXT);
      setSelectedOptionId(optionId);
      setSttSecondsLeft(session.sttSeconds);
      setPhase('stt');
    },
    [clearTimer, session.sttSeconds, stopQuestionAudio],
  );

  const startGame = async (options: StartInferenceSpeakingGameOptions = {}) => {
    if (isPreparingAssets) {
      return;
    }

    const shouldStartPaused = options.startPaused === true;
    clearTimer();
    stopQuestionAudio();
    setIsPreparingAssets(true);
    const preloadAssets = async () => {
      try {
        await Promise.all([preloadQuestionImages(), preloadQuestionAudio()]);
      } catch (error) {
        console.warn('[student-app] failed to preload inference speaking assets', error);
      }
    };
    if (!shouldStartPaused) {
      await preloadAssets();
    }
    setCurrentIndex(0);
    setSecondsLeft(session.questionSeconds);
    setSttSecondsLeft(session.sttSeconds);
    setSelectedOptionId(null);
    setCompletedAudioQuestionId(null);
    setIsPaused(shouldStartPaused);
    setResponses([]);
    resultHistoryRef.current = [];
    saveAssignedTrainingGameResults('language', []);
    sttTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
    sttFinalTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
    sttPartialTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
    sttCompletionTargetRef.current = null;
    isFinishingSttRef.current = false;
    setSttTranscript(EMPTY_STT_TRANSCRIPT);
    setSttStatusText(STT_LISTENING_TEXT);
    const firstQuestion = session.questions[0];
    const startedAt = Date.now();
    gameStartedAtRef.current = firstQuestion?.audioUrl ? null : startedAt;
    questionStartedAtRef.current = firstQuestion?.audioUrl ? null : startedAt;
    pauseStartedAtRef.current = null;
    setIsPreparingAssets(false);
    setPhase('question');
    if (shouldStartPaused) {
      void preloadAssets();
    }
  };

  const selectOption = (optionId: string) => {
    if (isPaused || phase !== 'question' || !isQuestionReady) {
      return;
    }

    clearTimer();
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

    if ((sttCompletionTargetRef.current as SttCompletionTarget | null) === 'done') {
      appendResponse(sttTranscriptRef.current);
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
    stopQuestionAudio();
    void cancelSpeechRecognition().catch(() => undefined);
    appendResponse(EMPTY_STT_TRANSCRIPT);

    setPhase('done');
  }, [appendResponse, clearTimer, finishSessionFromSttDueToTime, isPaused, phase, stopQuestionAudio]);

  const skipGame = useCallback(() => {
    if (phase === 'intro' || phase === 'done') {
      return;
    }

    clearTimer();
    stopQuestionAudio();
    void cancelSpeechRecognition().catch(() => undefined);

    const nextResults = [...resultHistoryRef.current];

    for (let index = 0; index < session.questions.length; index += 1) {
      const question = session.questions[index];
      const isRecorded = nextResults.some((result) => result.orderNo === index + 1);

      if (!question || isRecorded) {
        continue;
      }

      nextResults.push(
        toInferenceProblemResult({
          gameStartedAt: gameStartedAtRef.current,
          question,
          questionStartedAt: index === currentIndex ? questionStartedAtRef.current : Date.now(),
          secondsLeft: index === currentIndex ? secondsLeft : 0,
          selectedOptionId: null,
          sttText: EMPTY_STT_TRANSCRIPT,
          trialIndex: index,
        }),
      );
    }

    resultHistoryRef.current = nextResults;
    saveAssignedTrainingGameResults('language', nextResults);
    setIsPaused(false);
    setPhase('done');
  }, [clearTimer, currentIndex, phase, secondsLeft, session.questions, stopQuestionAudio]);

  const pauseGame = useCallback(() => {
    if (isPaused || phase === 'intro' || phase === 'done') {
      return;
    }

    clearTimer();
    stopQuestionAudio();
    void cancelSpeechRecognition().catch(() => undefined);
    pauseStartedAtRef.current = Date.now();
    setIsPaused(true);
  }, [clearTimer, isPaused, phase, stopQuestionAudio]);

  const resumeGame = useCallback(async () => {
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
    if (!isQuestionReady) {
      setIsPreparingAssets(true);
      try {
        await Promise.all([preloadQuestionImages(), preloadQuestionAudio()]);
      } catch (error) {
        console.warn('[student-app] failed to preload inference speaking assets on resume', error);
      } finally {
        setIsPreparingAssets(false);
      }
    }
    setIsPaused(false);
  }, [isQuestionReady, phase, preloadQuestionAudio, preloadQuestionImages]);

  useEffect(() => {
    const pauseForAppBackground = () => {
      pauseGame();
    };

    const stateSubscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState !== 'active') {
        pauseForAppBackground();
      }
    });
    const blurSubscription = AppState.addEventListener('blur', pauseForAppBackground);

    return () => {
      stateSubscription.remove();
      blurSubscription.remove();
    };
  }, [pauseGame]);

  useTotalTimeLimit({
    durationMs: session.totalTimeLimitMs,
    isRunning:
      !isPaused &&
      phase !== 'intro' &&
      phase !== 'done' &&
      (phase !== 'question' || isQuestionReady),
    onExpire: finishSessionDueToTime,
    preserveRemainingOnStop: true,
    resetKey: 'inference-speaking-session',
  });

  useEffect(() => {
    stopQuestionAudio();

    if (phase !== 'question' || isPaused || !currentQuestion) {
      return stopQuestionAudio;
    }

    if (!currentQuestion.audioUrl || completedAudioQuestionId === currentQuestion.id) {
      return stopQuestionAudio;
    }

    const { cleanup, player } = playAudioSourceWithCompletion(currentQuestion.audioUrl, {
      downloadFirst: true,
      fallbackMs: QUESTION_AUDIO_FALLBACK_MS,
      onComplete: markQuestionReady,
      updateInterval: 100,
      warnLabel: 'inference speaking question audio',
    });
    questionAudioCleanupRef.current = cleanup;
    questionAudioPlayerRef.current = player;

    return stopQuestionAudio;
  }, [
    completedAudioQuestionId,
    currentIndex,
    currentQuestion,
    isPaused,
    markQuestionReady,
    phase,
    stopQuestionAudio,
  ]);

  useEffect(() => {
    clearTimer();

    if (isPaused) {
      return clearTimer;
    }

    if (phase === 'question' && isQuestionReady) {
      intervalRef.current = setInterval(() => {
        setSecondsLeft((prevSeconds) => Math.max(prevSeconds - 1, 0));
      }, 1000);
    }

    if (phase === 'stt') {
      intervalRef.current = setInterval(() => {
        setSttSecondsLeft((prevSeconds) => Math.max(prevSeconds - 1, 0));
      }, 1000);
    }

    return clearTimer;
  }, [clearTimer, currentIndex, isPaused, isQuestionReady, phase]);

  useEffect(() => {
    if (!isPaused && isQuestionReady && phase === 'question' && secondsLeft === 0) {
      const timeout = setTimeout(() => {
        clearTimer();
        goToStt(null);
      }, 0);

      return () => clearTimeout(timeout);
    }
  }, [clearTimer, goToStt, isPaused, isQuestionReady, phase, secondsLeft]);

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
    currentQuestion,
    isPaused,
    isPreparingAssets,
    isQuestionReady,
    layoutTimer: {
      question: {
        durationMs: session.questionTimeMs,
        isRunning: !isPaused && isQuestionReady && phase === 'question',
        resetKey: `${currentIndex}-question`,
      },
      total: {
        durationMs: session.totalTimeLimitMs,
        isRunning:
          !isPaused &&
          phase !== 'intro' &&
          phase !== 'done' &&
          (phase !== 'question' || isQuestionReady),
        resetKey: 'inference-speaking-session',
      },
    },
    pauseGame,
    phase,
    remainingCount,
    secondsLeft,
    selectedOptionId,
    resumeGame,
    skipGame,
    sttSecondsLeft,
    sttText,
    totalCount,
    startGame,
    selectOption,
    finishSttStep,
  };
}

function prefetchInferenceQuestionImages(questions: readonly InferenceQuestion[]) {
  const imageUrls = Array.from(new Set(
    questions.map((question) => question.contextImageUrl).filter(Boolean),
  ));

  if (imageUrls.length === 0) {
    return Promise.resolve();
  }

  return Promise.race([
    ExpoImage.prefetch(imageUrls, 'memory-disk').then(() => undefined),
    new Promise<void>((resolve) => {
      setTimeout(resolve, QUESTION_IMAGE_PREFETCH_TIMEOUT_MS);
    }),
  ]).catch((error: unknown) => {
    console.warn('[student-app] failed to preload inference speaking question images', error);
  });
}

function readBackendInferenceSession(): InferenceSession {
  const payloadLevels = getPayloadLevels(
    getBackendTrainingGameLevels('language'),
    'REASONING_SPEECH',
  );
  const questions = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
    const context = `REASONING_SPEECH.levels[${levelIndex}].payload`;
    const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel;
    const expectedChoiceCount = optionalNumber(payload, 'choiceCount');
    const levelQuestions = requireArray(payload.questions, `${context}.questions`);

    return levelQuestions.map((question, index) =>
      toInferenceQuestion(
        question,
        difficultyLevel,
        expectedChoiceCount,
        `${context}.questions[${index}]`,
      ),
    );
  });

  if (questions.length === 0) {
    throw new Error('REASONING_SPEECH: backend questions are empty.');
  }

  logInferenceBackendAudioUrls(questions);

  const questionTimeMs = requirePositiveNumber(
    payloadLevels[0].payload,
    'answerTimeMs',
    'REASONING_SPEECH.levels[0].payload',
  );
  const sttTimeMs =
    optionalNumber(payloadLevels[0].payload, 'sttTimeMs') ?? DEFAULT_STT_TIME_MS;

  return {
    questionSeconds: toPositiveSeconds(questionTimeMs),
    questionTimeMs,
    questions,
    sttSeconds: toPositiveSeconds(sttTimeMs),
    sttTimeMs,
    totalTimeLimitMs: questions.length * (questionTimeMs + sttTimeMs),
  };
}

function logInferenceBackendAudioUrls(questions: readonly InferenceQuestion[]) {
  if (!__DEV__) {
    return;
  }

  // eslint-disable-next-line no-console -- Temporary debug log requested to diagnose device-specific audio issues.
  console.log(
    '[student-app][inference-speaking] backend audio urls',
    questions.map((question, index) => ({
      audioUrl: question.audioUrl,
      id: question.id,
      problemIndex: index,
      question: question.question,
    })),
  );
}

function logInferenceCurrentBackendAudio(question: InferenceQuestion, problemIndex: number) {
  if (!__DEV__) {
    return;
  }

  // eslint-disable-next-line no-console -- Temporary debug log requested to diagnose device-specific audio issues.
  console.log('[student-app][inference-speaking] current backend audio', {
    audioUrl: question.audioUrl,
    id: question.id,
    problemIndex,
    question: question.question,
  });
}

function toInferenceQuestion(
  question: unknown,
  difficultyLevel: number,
  expectedChoiceCount: number | undefined,
  context: string,
): InferenceQuestion {
  const backendQuestion = requireRecord(question, context);
  const audioUrl = optionalString(backendQuestion, 'audioUrl') ?? '';
  const contextImageUrl = optionalString(backendQuestion, 'contextImageUrl') ?? '';
  const options = readBackendTextChoiceOptions(
    backendQuestion.options,
    `${context}.options`,
    { expectedChoiceCount },
  );
  const answer = requireAnswerTextChoiceOption(options, `${context}.options`);

  return {
    answerId: answer.id,
    audioUrl,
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
    passage: requireString(backendQuestion, 'storyText', context),
    question: requireString(backendQuestion, 'question', context),
  };
}

function toInferenceProblemResult({
  gameStartedAt,
  question,
  questionStartedAt,
  secondsLeft,
  selectedOptionId,
  sttText,
  trialIndex,
}: {
  gameStartedAt: number | null;
  question: InferenceQuestion;
  questionStartedAt: number | null;
  secondsLeft: number;
  selectedOptionId: string | null;
  sttText: string;
  trialIndex: number;
}): GameProblemResult {
  const submittedAt = Date.now();

  return {
    answerChangeCount: 0,
    durationMs: submittedAt - (questionStartedAt ?? submittedAt),
    isCorrect: selectedOptionId === question.answerId,
    orderNo: trialIndex + 1,
    presentedPayload: JSON.stringify(question),
    problemId: toNullableProblemId(question.id),
    resultPayload: {
      answerId: question.answerId,
      difficultyLevel: question.level,
      questionId: question.id,
      secondsLeft,
      selectedOptionId,
      sttText,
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

function readDifficultyLevel(value: unknown): InferenceQuestion['level'] {
  return requireDifficultyLevel(
    value,
    [1, 2, 3] as const,
    'REASONING_SPEECH.difficultyLevel',
  );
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
