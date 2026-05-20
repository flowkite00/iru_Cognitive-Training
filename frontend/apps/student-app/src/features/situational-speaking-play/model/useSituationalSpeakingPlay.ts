import {
  type AudioSource,
  type AudioPlayer,
} from 'expo-audio';
import { Image as ExpoImage } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, type ImageSourcePropType } from 'react-native';

import fallbackContextImage from '@/assets/images/situational-speaking/references/animal-cast-reference.png';
import situationQuestionPromptAudio from '@/assets/sounds/situational-speaking/situation-question-talking.mp3';
import {
  getPayloadLevels,
  optionalNumber,
  optionalString,
  requireArray,
  requireBoolean,
  requireDifficultyLevel,
  requirePositiveNumber,
  requireRecord,
  requireString,
  toImageSource,
  toNullableProblemId,
} from '@/src/features/session-flow/model/backendPayload';
import { createResultTiming } from '@/src/features/session-flow/model/resultTiming';
import {
  getBackendTrainingGameLevels,
  saveAssignedTrainingGameResults,
  setActiveAttentionResultOrderNo,
} from '@/src/features/session-flow/model/store';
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

import type {
  SituationalChoiceKind,
  SituationalSpeakingChoice,
  SituationalSpeakingLevel,
  SituationalSpeakingProblem,
} from './types';

const SITUATIONAL_ASSET_PREFETCH_TIMEOUT_MS = 5000;
const SITUATIONAL_AUDIO_FALLBACK_MS = 30000;
const SITUATIONAL_PROMPT_AUDIO_FALLBACK_MS = 8000;
const DEFAULT_STT_TIME_MS = 10000;
const EMPTY_STT_TRANSCRIPT = '';
const STT_LISTENING_TEXT = '음성을 듣는 중이에요...';
const STT_DONE_TEXT = '생각을 저장했어요.';
const STT_EMPTY_TEXT = '말을 인식하지 못했어요.';
const STT_PERMISSION_TEXT = '마이크 권한이 필요해요.';
const STT_UNAVAILABLE_TEXT = '이 기기에서 음성 인식을 사용할 수 없어요.';
const STT_ERROR_TEXT = '음성 인식을 실패했어요.';

type SituationalAudioSource = NonNullable<AudioSource>;

type SituationalSpeakingSession = {
  problems: SituationalSpeakingProblem[];
  sttSeconds: number;
  sttTimeMs: number;
  totalTimeLimitMs: number;
};

type StartSituationalSpeakingGameOptions = {
  startPaused?: boolean;
};

export type UseSituationalSpeakingPlayResult = {
  choices: SituationalSpeakingChoice[];
  completeRound: (choice?: SituationalSpeakingChoice) => void;
  currentProblem: SituationalSpeakingProblem;
  isPaused: boolean;
  isQuestionReady: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  pauseGame: () => void;
  phase: 'intro' | 'playing' | 'stt' | 'done';
  isPreparingAssets: boolean;
  remainingCount: number;
  resetSession: (options?: StartSituationalSpeakingGameOptions) => void | Promise<void>;
  resumeGame: () => void;
  selectedChoice: SituationalSpeakingChoice | null;
  selectedChoiceId: string | null;
  sessionEnded: boolean;
  skipGame: () => void;
  startGame: (options?: StartSituationalSpeakingGameOptions) => void | Promise<void>;
  finishSttStep: () => void;
  sttSecondsLeft: number;
  sttText: string;
};

export function useSituationalSpeakingPlay(): UseSituationalSpeakingPlayResult {
  const session = useMemo(() => readBackendSituationalSession(), []);
  const sessionProblems = session.problems;
  const [roundIndex, setRoundIndex] = useState(0);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [isPreparingAssets, setIsPreparingAssets] = useState(false);
  const [isQuestionReady, setIsQuestionReady] = useState(false);
  const [isSttActive, setIsSttActive] = useState(false);
  const [sttSecondsLeft, setSttSecondsLeft] = useState(session.sttSeconds);
  const [sttTranscript, setSttTranscript] = useState(EMPTY_STT_TRANSCRIPT);
  const [sttStatusText, setSttStatusText] = useState(STT_LISTENING_TEXT);
  const [totalRemainingMs, setTotalRemainingMs] = useState(session.totalTimeLimitMs);
  const [isPaused, setIsPaused] = useState(false);

  const roundSettledRef = useRef(false);
  const roundTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedHoldTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sttIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const roundStartedAtRef = useRef<number | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const roundRemainingMsRef = useRef(0);
  const roundTimerStartedAtRef = useRef<number | null>(null);
  const pauseStartedAtRef = useRef<number | null>(null);
  const totalRemainingMsRef = useRef(session.totalTimeLimitMs);
  const totalTimerStartedAtRef = useRef<number | null>(null);
  const audioPlayerRef = useRef<AudioPlayer | null>(null);
  const audioCleanupRef = useRef<(() => void) | null>(null);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);
  const completeRoundRef = useRef<(choice?: SituationalSpeakingChoice) => void>(() => undefined);
  const finishSessionDueToTimeRef = useRef<() => void>(() => undefined);
  const preloadPromiseRef = useRef<Promise<void> | null>(null);
  const isQuestionReadyRef = useRef(false);
  const sessionEndedRef = useRef(false);
  const isPausedRef = useRef(false);
  const isSttActiveRef = useRef(false);
  const sttTranscriptRef = useRef(EMPTY_STT_TRANSCRIPT);
  const sttFinalTranscriptRef = useRef(EMPTY_STT_TRANSCRIPT);
  const sttPartialTranscriptRef = useRef(EMPTY_STT_TRANSCRIPT);
  const isFinishingSttRef = useRef(false);
  const shouldSkipNextSttCleanupCancelRef = useRef(false);

  const currentProblem = sessionProblems[Math.min(roundIndex, sessionProblems.length - 1)];
  const choices = currentProblem.choices;
  const selectedChoice = choices.find((choice) => choice.id === selectedChoiceId) ?? null;

  useEffect(() => {
    setActiveAttentionResultOrderNo(
      'language',
      hasStarted && !isPaused && !sessionEnded && isQuestionReady ? roundIndex + 1 : null,
    );

    return () => setActiveAttentionResultOrderNo('language', null);
  }, [hasStarted, isPaused, isQuestionReady, roundIndex, sessionEnded]);

  useEffect(() => {
    sessionEndedRef.current = sessionEnded;
  }, [sessionEnded]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    isSttActiveRef.current = isSttActive;
  }, [isSttActive]);

  useEffect(() => {
    if (!hasStarted || sessionEnded) {
      return;
    }

    logSituationalCurrentBackendAudio(currentProblem, roundIndex);
  }, [currentProblem, hasStarted, roundIndex, sessionEnded]);

  const preloadProblemAssets = useCallback(() => {
    if (preloadPromiseRef.current) {
      return preloadPromiseRef.current;
    }

    const imagePreload = Promise.race([
      preloadSituationalImages(sessionProblems),
      new Promise<void>((resolve) => {
        setTimeout(resolve, SITUATIONAL_ASSET_PREFETCH_TIMEOUT_MS);
      }),
    ]).then(() => undefined);

    const audioPreload = preloadAudioSources(
      sessionProblems
        .map((problem) => problem.audioUrl)
        .filter((audioUrl): audioUrl is string => audioUrl.length > 0),
      {
        warnLabel: 'situational speaking backend audio',
      },
    ).then(() => undefined);

    preloadPromiseRef.current = Promise.all([imagePreload, audioPreload]).then(() => undefined);

    return preloadPromiseRef.current;
  }, [sessionProblems]);

  const preloadProblemAudio = useCallback((problem: SituationalSpeakingProblem) => {
    if (!problem.audioUrl) {
      return Promise.resolve(true);
    }

    return preloadAudioSources([problem.audioUrl], {
      warnLabel: 'situational speaking current backend audio',
    });
  }, []);

  // 인트로 화면 진입과 동시에 백그라운드 preload 시작
  // → 시작하기 클릭 시 이미 완료되어 있어 즉시 게임 시작
  useEffect(() => {
    void preloadProblemAssets();
  }, [preloadProblemAssets]);

  const updateQuestionReady = useCallback((nextValue: boolean) => {
    isQuestionReadyRef.current = nextValue;
    setIsQuestionReady(nextValue);
  }, []);

  const clearTimers = useCallback(() => {
    if (roundTimeoutRef.current) {
      clearTimeout(roundTimeoutRef.current);
      roundTimeoutRef.current = null;
    }
    roundTimerStartedAtRef.current = null;

    if (selectedHoldTimeoutRef.current) {
      clearTimeout(selectedHoldTimeoutRef.current);
      selectedHoldTimeoutRef.current = null;
    }

    if (sttIntervalRef.current) {
      clearInterval(sttIntervalRef.current);
      sttIntervalRef.current = null;
    }
  }, []);

  const pauseRoundTimer = useCallback(() => {
    if (roundTimeoutRef.current) {
      clearTimeout(roundTimeoutRef.current);
      roundTimeoutRef.current = null;
    }

    if (roundTimerStartedAtRef.current !== null) {
      roundRemainingMsRef.current = Math.max(
        roundRemainingMsRef.current - (Date.now() - roundTimerStartedAtRef.current),
        0,
      );
      roundTimerStartedAtRef.current = null;
    }

    if (selectedHoldTimeoutRef.current) {
      clearTimeout(selectedHoldTimeoutRef.current);
      selectedHoldTimeoutRef.current = null;
    }
  }, []);

  const clearSessionTimer = useCallback(() => {
    if (sessionTimeoutRef.current) {
      clearTimeout(sessionTimeoutRef.current);
      sessionTimeoutRef.current = null;
    }
  }, []);

  const pauseTotalTimer = useCallback(() => {
    clearSessionTimer();

    if (totalTimerStartedAtRef.current === null) {
      return;
    }

    const elapsedMs = Date.now() - totalTimerStartedAtRef.current;
    totalTimerStartedAtRef.current = null;
    const nextRemainingMs = Math.max(totalRemainingMsRef.current - elapsedMs, 0);

    totalRemainingMsRef.current = nextRemainingMs;
    setTotalRemainingMs(nextRemainingMs);
  }, [clearSessionTimer]);

  const startTotalTimer = useCallback(() => {
    clearSessionTimer();

    if (totalRemainingMsRef.current <= 0) {
      finishSessionDueToTimeRef.current();
      return;
    }

    totalTimerStartedAtRef.current = Date.now();
    sessionTimeoutRef.current = setTimeout(() => {
      totalRemainingMsRef.current = 0;
      totalTimerStartedAtRef.current = null;
      setTotalRemainingMs(0);
      finishSessionDueToTimeRef.current();
    }, totalRemainingMsRef.current);
  }, [clearSessionTimer]);

  const stopProblemAudio = useCallback(() => {
    audioCleanupRef.current?.();
    audioCleanupRef.current = null;
    stopAndRemoveAudioPlayer(audioPlayerRef.current);
    audioPlayerRef.current = null;
  }, []);

  useFocusEffect(
    useCallback(() => {
      return () => {
        stopProblemAudio();
      };
    }, [stopProblemAudio]),
  );

  const startQuestionTimer = useCallback(
    (problem: SituationalSpeakingProblem) => {
      if (roundSettledRef.current || sessionEndedRef.current || isPausedRef.current) {
        return;
      }

      if (roundTimeoutRef.current) {
        clearTimeout(roundTimeoutRef.current);
        roundTimeoutRef.current = null;
      }

      roundStartedAtRef.current = Date.now();
      roundRemainingMsRef.current = problem.answerTimeMs;
      updateQuestionReady(true);
      startTotalTimer();
      roundTimeoutRef.current = setTimeout(() => {
        completeRoundRef.current();
      }, problem.answerTimeMs);
      roundTimerStartedAtRef.current = Date.now();
    },
    [startTotalTimer, updateQuestionReady],
  );

  const resetSttState = useCallback(() => {
    sttTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
    sttFinalTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
    sttPartialTranscriptRef.current = EMPTY_STT_TRANSCRIPT;
    isFinishingSttRef.current = false;
    setSttTranscript(EMPTY_STT_TRANSCRIPT);
    setSttStatusText(STT_LISTENING_TEXT);
    setSttSecondsLeft(session.sttSeconds);
  }, [session.sttSeconds]);

  const playSituationalAudio = useCallback(
    ({
      onComplete,
      source,
      sourceLabel,
    }: {
      onComplete: () => void;
      source: SituationalAudioSource;
      sourceLabel: string;
    }) => {
      stopProblemAudio();
      logSituationalAudioPlayback('start', {
        source,
        sourceLabel,
      });

      const { cleanup, player } = playAudioSourceWithCompletion(source, {
        downloadFirst: typeof source === 'string',
        fallbackMs:
          sourceLabel === 'local question prompt audio'
            ? SITUATIONAL_PROMPT_AUDIO_FALLBACK_MS
            : SITUATIONAL_AUDIO_FALLBACK_MS,
        onComplete: () => {
          logSituationalAudioPlayback('complete', {
            source,
            sourceLabel,
          });
          onComplete();
        },
        updateInterval: 100,
        warnLabel: `situational speaking ${sourceLabel}`,
      });
      audioCleanupRef.current = cleanup;
      audioPlayerRef.current = player;
    },
    [stopProblemAudio],
  );

  const playQuestionPromptAudio = useCallback(
    (problem: SituationalSpeakingProblem) => {
      playSituationalAudio({
        onComplete: () => startQuestionTimer(problem),
        source: situationQuestionPromptAudio,
        sourceLabel: 'local question prompt audio',
      });
    },
    [playSituationalAudio, startQuestionTimer],
  );

  const playProblemAudio = useCallback(
    (problem: SituationalSpeakingProblem) => {
      stopProblemAudio();
      const problemIndex = sessionProblems.findIndex((sessionProblem) => (
        sessionProblem.id === problem.id
      ));

      if (!problem.audioUrl) {
        logSituationalMissingBackendAudio(problem, problemIndex);
        playQuestionPromptAudio(problem);
        return;
      }

      playSituationalAudio({
        onComplete: () => playQuestionPromptAudio(problem),
        source: problem.audioUrl,
        sourceLabel: `backend situation audio #${problemIndex + 1}`,
      });
    },
    [playQuestionPromptAudio, playSituationalAudio, sessionProblems, stopProblemAudio],
  );

  const advanceRound = useCallback(() => {
    if (isPausedRef.current) {
      return;
    }

    if (roundIndex >= sessionProblems.length - 1) {
      stopProblemAudio();
      saveAssignedTrainingGameResults('language', resultHistoryRef.current);
      setSessionEnded(true);
      return;
    }

    setSelectedChoiceId(null);
    setIsSttActive(false);
    resetSttState();
    setRoundIndex((current) => current + 1);
    updateQuestionReady(false);
    roundSettledRef.current = false;
    roundStartedAtRef.current = null;
  }, [
    resetSttState,
    roundIndex,
    sessionProblems,
    stopProblemAudio,
    updateQuestionReady,
  ]);

  const recordCurrentRoundResult = useCallback(
    (sttText: string) => {
      if (resultHistoryRef.current.some((result) => result.orderNo === roundIndex + 1)) {
        return;
      }

      const choice = selectedChoiceId
        ? choices.find((candidateChoice) => candidateChoice.id === selectedChoiceId) ?? null
        : null;

      resultHistoryRef.current = [
        ...resultHistoryRef.current,
        toSituationalProblemResult({
          choice,
          gameStartedAt: gameStartedAtRef.current,
          problem: currentProblem,
          questionStartedAt: roundStartedAtRef.current,
          sttText,
          trialIndex: resultHistoryRef.current.length,
        }),
      ];
    },
    [choices, currentProblem, roundIndex, selectedChoiceId],
  );

  const goToStt = useCallback(
    (choice?: SituationalSpeakingChoice | null) => {
      clearTimers();
      stopProblemAudio();
      updateQuestionReady(false);
      setSelectedChoiceId(choice?.id ?? null);
      resetSttState();
      setIsSttActive(true);
    },
    [clearTimers, resetSttState, stopProblemAudio, updateQuestionReady],
  );

  const completeRound = useCallback(
    (choice?: SituationalSpeakingChoice) => {
      if (
        isPaused ||
        !hasStarted ||
        !isQuestionReadyRef.current ||
        roundSettledRef.current ||
        sessionEnded
      ) {
        return;
      }

      roundSettledRef.current = true;
      clearTimers();
      updateQuestionReady(false);
      goToStt(choice ?? null);
    },
    [
      clearTimers,
      goToStt,
      hasStarted,
      isPaused,
      sessionEnded,
      updateQuestionReady,
    ],
  );

  useEffect(() => {
    completeRoundRef.current = completeRound;
  }, [completeRound]);

  const startGameAfterPreload = useCallback(async (options: StartSituationalSpeakingGameOptions = {}) => {
    const shouldStartPaused = options.startPaused === true;

    clearTimers();
    clearSessionTimer();
    setIsPreparingAssets(true);
    if (!shouldStartPaused) {
      await preloadProblemAssets();
    }
    resultHistoryRef.current = [];
    saveAssignedTrainingGameResults('language', []);
    totalRemainingMsRef.current = session.totalTimeLimitMs;
    totalTimerStartedAtRef.current = null;
    pauseStartedAtRef.current = null;
    roundRemainingMsRef.current = 0;
    roundTimerStartedAtRef.current = null;
    setTotalRemainingMs(session.totalTimeLimitMs);
    setRoundIndex(0);
    setSelectedChoiceId(null);
    setIsSttActive(false);
    resetSttState();
    setSessionEnded(false);
    isPausedRef.current = shouldStartPaused;
    setIsPaused(shouldStartPaused);
    setHasStarted(true);
    updateQuestionReady(false);
    roundSettledRef.current = false;
    const startedAt = Date.now();
    gameStartedAtRef.current = startedAt;
    roundStartedAtRef.current = null;
    setIsPreparingAssets(false);
    if (shouldStartPaused) {
      void preloadProblemAssets();
    }
  }, [
    clearSessionTimer,
    clearTimers,
    preloadProblemAssets,
    resetSttState,
    session.totalTimeLimitMs,
    updateQuestionReady,
  ]);

  const startGame = useCallback((options: StartSituationalSpeakingGameOptions = {}) => {
    if (isPreparingAssets) {
      return Promise.resolve();
    }

    return startGameAfterPreload(options);
  }, [isPreparingAssets, startGameAfterPreload]);

  const finishSessionDueToTime = useCallback(() => {
    if (isPaused || !hasStarted || sessionEnded) {
      return;
    }

    clearTimers();
    clearSessionTimer();
    totalTimerStartedAtRef.current = null;
    updateQuestionReady(false);
    stopProblemAudio();
    void cancelSpeechRecognition().catch(() => undefined);
    void cancelSpeechRecognition().catch(() => undefined);

    if (isSttActiveRef.current || !roundSettledRef.current) {
      roundSettledRef.current = true;
      recordCurrentRoundResult(
        isSttActiveRef.current ? sttTranscriptRef.current : EMPTY_STT_TRANSCRIPT,
      );
    }

    saveAssignedTrainingGameResults('language', resultHistoryRef.current);
    setSelectedChoiceId(null);
    setIsSttActive(false);
    setSessionEnded(true);
  }, [
    clearSessionTimer,
    clearTimers,
    hasStarted,
    isPaused,
    recordCurrentRoundResult,
    sessionEnded,
    stopProblemAudio,
    updateQuestionReady,
  ]);

  useEffect(() => {
    finishSessionDueToTimeRef.current = finishSessionDueToTime;
  }, [finishSessionDueToTime]);

  const skipGame = useCallback(() => {
    if (!hasStarted || sessionEnded) {
      return;
    }

    clearTimers();
    clearSessionTimer();
    totalTimerStartedAtRef.current = null;
    updateQuestionReady(false);
    stopProblemAudio();

    const recordedOrderNos = new Set(resultHistoryRef.current.map((result) => result.orderNo));
    const skippedAt = Date.now();
    const nextResults = [...resultHistoryRef.current];

    sessionProblems.forEach((problem, problemIndex) => {
      const orderNo = problemIndex + 1;

      if (recordedOrderNos.has(orderNo)) {
        return;
      }

      nextResults.push(
        toSituationalProblemResult({
          choice: null,
          gameStartedAt: gameStartedAtRef.current,
          problem,
          questionStartedAt: problemIndex === roundIndex ? roundStartedAtRef.current : skippedAt,
          sttText:
            problemIndex === roundIndex && isSttActiveRef.current
              ? sttTranscriptRef.current
              : EMPTY_STT_TRANSCRIPT,
          trialIndex: problemIndex,
        }),
      );
    });

    roundSettledRef.current = true;
    resultHistoryRef.current = nextResults;
    saveAssignedTrainingGameResults('language', nextResults);
    setSelectedChoiceId(null);
    setIsSttActive(false);
    setIsPaused(false);
    setSessionEnded(true);
  }, [
    clearSessionTimer,
    clearTimers,
    hasStarted,
    roundIndex,
    sessionEnded,
    sessionProblems,
    stopProblemAudio,
    updateQuestionReady,
  ]);

  const finishSttStep = useCallback(async () => {
    if (isPaused || !isSttActiveRef.current || isFinishingSttRef.current) {
      return;
    }

    isFinishingSttRef.current = true;
    if (sttIntervalRef.current) {
      clearInterval(sttIntervalRef.current);
      sttIntervalRef.current = null;
    }

    await stopSpeechRecognition().catch(() => undefined);

    if (!isSttActiveRef.current) {
      return;
    }

    pauseTotalTimer();
    recordCurrentRoundResult(sttTranscriptRef.current);
    shouldSkipNextSttCleanupCancelRef.current = true;
    setIsSttActive(false);
    isFinishingSttRef.current = false;
    advanceRound();
  }, [advanceRound, isPaused, pauseTotalTimer, recordCurrentRoundResult]);

  useEffect(
    () => () => {
      clearTimers();
      clearSessionTimer();
      stopProblemAudio();
      void cancelSpeechRecognition().catch(() => undefined);
    },
    [clearSessionTimer, clearTimers, stopProblemAudio],
  );

  const phase = !hasStarted ? 'intro' : sessionEnded ? 'done' : isSttActive ? 'stt' : 'playing';
  const remainingCount = sessionEnded ? 0 : Math.max(sessionProblems.length - roundIndex, 0);

  useEffect(() => {
    if (
      !hasStarted ||
      sessionEnded ||
      isPaused ||
      isSttActive ||
      isQuestionReady ||
      !currentProblem
    ) {
      return undefined;
    }

    playProblemAudio(currentProblem);

    return () => {
      stopProblemAudio();
    };
  }, [
    currentProblem,
    hasStarted,
    isPaused,
    isQuestionReady,
    isSttActive,
    playProblemAudio,
    sessionEnded,
    stopProblemAudio,
  ]);

  const pauseGame = useCallback(() => {
    if (
      isPaused ||
      (phase !== 'playing' && phase !== 'stt') ||
      sessionEnded ||
      (phase === 'playing' && selectedChoiceId !== null)
    ) {
      return;
    }

    if (phase === 'stt') {
      clearTimers();
      void cancelSpeechRecognition().catch(() => undefined);
      pauseTotalTimer();
    } else if (isQuestionReady) {
      pauseRoundTimer();
      pauseTotalTimer();
    } else {
      stopProblemAudio();
      updateQuestionReady(false);
    }
    pauseStartedAtRef.current = Date.now();
    isPausedRef.current = true;
    setIsPaused(true);
  }, [
    isPaused,
    isQuestionReady,
    clearTimers,
    pauseTotalTimer,
    pauseRoundTimer,
    phase,
    selectedChoiceId,
    sessionEnded,
    stopProblemAudio,
    updateQuestionReady,
  ]);

  const resumeGame = useCallback(async () => {
    if ((phase !== 'playing' && phase !== 'stt') || sessionEnded) {
      return;
    }

    isPausedRef.current = false;
    const pauseStartedAt = pauseStartedAtRef.current;
    if (pauseStartedAt !== null) {
      const pauseDurationMs = Date.now() - pauseStartedAt;
      if (roundStartedAtRef.current !== null) {
        roundStartedAtRef.current += pauseDurationMs;
      }
      if (gameStartedAtRef.current !== null) {
        gameStartedAtRef.current += pauseDurationMs;
      }
    }
    pauseStartedAtRef.current = null;
    setIsPaused(false);
    if (phase === 'stt') {
      startTotalTimer();
      return;
    }
    if (!isQuestionReadyRef.current) {
      setIsPreparingAssets(true);
      await preloadProblemAudio(currentProblem);
      setIsPreparingAssets(false);
      return;
    }
    startTotalTimer();
    roundTimeoutRef.current = setTimeout(() => {
      completeRoundRef.current();
    }, Math.max(roundRemainingMsRef.current, 0));
    roundTimerStartedAtRef.current = Date.now();
  }, [currentProblem, phase, preloadProblemAudio, sessionEnded, startTotalTimer]);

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

  useEffect(() => {
    if (!isSttActive || isPaused) {
      if (sttIntervalRef.current) {
        clearInterval(sttIntervalRef.current);
        sttIntervalRef.current = null;
      }
      return;
    }

    sttIntervalRef.current = setInterval(() => {
      setSttSecondsLeft((prevSeconds) => Math.max(prevSeconds - 1, 0));
    }, 1000);

    return () => {
      if (sttIntervalRef.current) {
        clearInterval(sttIntervalRef.current);
        sttIntervalRef.current = null;
      }
    };
  }, [isPaused, isSttActive]);

  useEffect(() => {
    if (!isPaused && isSttActive && sttSecondsLeft === 0) {
      const timeout = setTimeout(() => {
        void finishSttStep();
      }, 0);

      return () => clearTimeout(timeout);
    }
  }, [finishSttStep, isPaused, isSttActive, sttSecondsLeft]);

  useEffect(() => {
    if (!isSttActive || isPaused) {
      if (shouldSkipNextSttCleanupCancelRef.current) {
        shouldSkipNextSttCleanupCancelRef.current = false;
      } else {
        void cancelSpeechRecognition().catch(() => undefined);
      }
      return undefined;
    }

    let isActive = true;
    let restartTimeout: ReturnType<typeof setTimeout> | null = null;
    const restartListening = () => {
      if (restartTimeout || !isActive || isFinishingSttRef.current || !isSttActiveRef.current) {
        return;
      }

      restartTimeout = setTimeout(() => {
        restartTimeout = null;

        if (!isActive || isFinishingSttRef.current || !isSttActiveRef.current) {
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
      if (shouldSkipNextSttCleanupCancelRef.current) {
        shouldSkipNextSttCleanupCancelRef.current = false;
      } else {
        void cancelSpeechRecognition().catch(() => undefined);
      }
    };
  }, [isPaused, isSttActive]);

  const sttText = useMemo(() => {
    if (!isSttActive) {
      return '';
    }

    return sttTranscript || sttStatusText;
  }, [isSttActive, sttStatusText, sttTranscript]);

  return {
    choices,
    completeRound,
    currentProblem,
    isPaused,
    isQuestionReady,
    layoutTimer: {
      question: {
        durationMs: currentProblem.answerTimeMs,
        isRunning:
          phase === 'playing' && !isPaused && isQuestionReady && selectedChoiceId === null,
        resetKey: currentProblem.id,
      },
      total: {
        durationMs: totalRemainingMs,
        isRunning:
          phase !== 'intro' &&
          phase !== 'done' &&
          !isPaused &&
          (phase === 'stt' || (isQuestionReady && selectedChoiceId === null)),
        resetKey: 'situational-speaking-session',
      },
    },
    pauseGame,
    phase,
    isPreparingAssets,
    remainingCount,
    resetSession: startGame,
    resumeGame,
    selectedChoice,
    selectedChoiceId,
    sessionEnded,
    skipGame,
    startGame,
    finishSttStep,
    sttSecondsLeft,
    sttText,
  };
}

function readBackendSituationalSession(): SituationalSpeakingSession {
  const payloadLevels = getPayloadLevels(getBackendTrainingGameLevels('language'), 'SOCIAL_SKILL');
  let totalSessionSeconds = 0;
  const problems = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
    const context = `SOCIAL_SKILL.levels[${levelIndex}].payload`;
    const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel;
    const answerTimeMs = requirePositiveNumber(payload, 'answerTimeMs', context);
    const levelTotalSessionTime = optionalNumber(payload, 'totalSessionTime');
    const questions = requireArray(payload.questions, `${context}.questions`);

    totalSessionSeconds = Math.max(totalSessionSeconds, levelTotalSessionTime ?? 0);

    return questions.map((question, index) =>
      toSituationalProblem(
        question,
        {
          answerTimeMs,
          difficultyLevel,
        },
        `${context}.questions[${index}]`,
      ),
    );
  });

  if (problems.length === 0) {
    throw new Error('SOCIAL_SKILL: backend questions are empty.');
  }

  logSituationalBackendAudioUrls(problems);
  const sttTimeMs =
    optionalNumber(payloadLevels[0].payload, 'sttTimeMs') ?? DEFAULT_STT_TIME_MS;

  return {
    problems,
    sttSeconds: Math.max(1, Math.ceil(sttTimeMs / 1000)),
    sttTimeMs,
    totalTimeLimitMs:
      totalSessionSeconds > 0
        ? totalSessionSeconds * 1000
        : problems.reduce((sum, problem) => sum + problem.answerTimeMs + sttTimeMs, 0),
  };
}

function logSituationalBackendAudioUrls(problems: readonly SituationalSpeakingProblem[]) {
  if (!__DEV__) {
    return;
  }

  // eslint-disable-next-line no-console -- Temporary debug log requested to diagnose device-specific audio issues.
  console.log(
    '[student-app][situational-speaking] backend audio urls',
    problems.map((problem, index) => ({
      audioUrl: problem.audioUrl,
      id: problem.id,
      problemIndex: index,
      situation: problem.situation,
      speakerALine: problem.speakerALine,
    })),
  );
}

function logSituationalCurrentBackendAudio(
  problem: SituationalSpeakingProblem,
  problemIndex: number,
) {
  if (!__DEV__) {
    return;
  }

  // eslint-disable-next-line no-console -- Temporary debug log requested to diagnose device-specific audio issues.
  console.log('[student-app][situational-speaking] current backend audio', {
    audioUrl: problem.audioUrl,
    id: problem.id,
    problemIndex,
    situation: problem.situation,
    speakerALine: problem.speakerALine,
  });
}

function logSituationalMissingBackendAudio(
  problem: SituationalSpeakingProblem,
  problemIndex: number,
) {
  if (!__DEV__) {
    return;
  }

  console.warn('[student-app][situational-speaking] missing backend audio url', {
    id: problem.id,
    problemIndex,
    situation: problem.situation,
    speakerALine: problem.speakerALine,
  });
}

function logSituationalAudioPlayback(
  event: 'complete' | 'start',
  {
    source,
    sourceLabel,
  }: {
    source: SituationalAudioSource;
    sourceLabel: string;
  },
) {
  if (!__DEV__) {
    return;
  }

  // eslint-disable-next-line no-console -- Temporary debug log requested to diagnose device-specific audio issues.
  console.log(`[student-app][situational-speaking] audio ${event}`, {
    source,
    sourceLabel,
  });
}

function toSituationalProblem(
  question: unknown,
  config: {
    answerTimeMs: number;
    difficultyLevel: number;
  },
  context: string,
): SituationalSpeakingProblem {
  const backendQuestion = requireRecord(question, context);
  const questionId = requireString(backendQuestion, 'questionId', context);
  const contextImageUrl = optionalString(backendQuestion, 'contextImageUrl') ?? null;
  const contextImage = readContextImage(contextImageUrl, `${context}.contextImageUrl`);
  const audioUrl =
    optionalString(backendQuestion, 'audioUrl') ??
    optionalString(backendQuestion, 'speechAudioUrl') ??
    optionalString(backendQuestion, 'questionAudioUrl') ??
    '';
  const speakerALine = requireString(backendQuestion, 'question', context);
  const situation =
    optionalString(backendQuestion, 'situation') ??
    optionalString(backendQuestion, 'situationText') ??
    speakerALine;
  const options = requireArray(backendQuestion.options, `${context}.options`)
    .map((option, index) => toSituationalChoice(option, `${context}.options[${index}]`, index));
  const answer = options.find((choice) => choice.kind === 'correct');

  if (!answer) {
    throw new Error(`${context}.options: expected correct answer.`);
  }

  return {
    answerTimeMs: config.answerTimeMs,
    audioUrl,
    choices: options,
    contextImage,
    contextImageUrl: contextImageUrl ?? '',
    contextType: 'social-skill',
    correctChoiceId: answer.id,
    id: questionId,
    illustrationPrompt: contextImageUrl ?? '',
    level: readDifficultyLevel(config.difficultyLevel),
    sceneId: questionId,
    situation,
    speakerA: 'A',
    speakerALine,
  };
}

function readContextImage(
  contextImageUrl: string | null,
  context: string,
): ImageSourcePropType {
  if (!contextImageUrl) {
    return fallbackContextImage;
  }

  return toImageSource(contextImageUrl, context);
}

function toSituationalChoice(
  option: unknown,
  context: string,
  optionIndex: number,
): SituationalSpeakingChoice {
  const backendOption = requireRecord(option, context);
  const optionOrder = optionalNumber(backendOption, 'optionOrder') ?? optionIndex;
  const optionId = optionalNumber(backendOption, 'optionId');
  const kind = toChoiceKind(requireString(backendOption, 'type', context));
  const isAnswer = requireBoolean(backendOption, 'isAnswer', context);

  return {
    id: optionId ? String(optionId) : `option-${optionOrder}`,
    kind: isAnswer ? 'correct' : kind,
    text: requireString(backendOption, 'optionText', context),
  };
}

function toChoiceKind(value: string): SituationalChoiceKind {
  if (value === 'CORRECT') {
    return 'correct';
  }

  if (value === 'WEIRD') {
    return 'offTopic';
  }

  if (value === 'HOSTILE') {
    return 'hurtful';
  }

  throw new Error(`SOCIAL_SKILL.choice.type: unsupported type ${value}.`);
}

function toSituationalProblemResult({
  choice,
  gameStartedAt,
  problem,
  questionStartedAt,
  sttText,
  trialIndex,
}: {
  choice: SituationalSpeakingChoice | null;
  gameStartedAt: number | null;
  problem: SituationalSpeakingProblem;
  questionStartedAt: number | null;
  sttText: string;
  trialIndex: number;
}): GameProblemResult {
  const submittedAt = Date.now();

  return {
    answerChangeCount: 0,
    durationMs: submittedAt - (questionStartedAt ?? submittedAt),
    isCorrect: choice?.id === problem.correctChoiceId,
    orderNo: trialIndex + 1,
    presentedPayload: JSON.stringify({
      choices: problem.choices,
      questionId: problem.id,
      speakerALine: problem.speakerALine,
      situation: problem.situation,
    }),
    problemId: toNullableProblemId(problem.id),
    resultPayload: {
      audioUrl: problem.audioUrl,
      choiceKind: choice?.kind ?? null,
      contextImageUrl: problem.contextImageUrl,
      correctChoiceId: problem.correctChoiceId,
      difficultyLevel: problem.level,
      questionId: problem.id,
      selectedChoiceId: choice?.id ?? null,
      situation: problem.situation,
      sttText,
      trialIndex: trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: choice?.id ?? 'NONE',
    ...createResultTiming({
      gameStartedAt,
      submittedAt,
      trialStartedAt: questionStartedAt,
    }),
  };
}

function readDifficultyLevel(value: number): SituationalSpeakingLevel {
  return requireDifficultyLevel(
    value,
    [1, 2, 3, 4, 5] as const,
    'SOCIAL_SKILL.difficultyLevel',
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

async function preloadSituationalImages(problems: readonly SituationalSpeakingProblem[]) {
  const imageUrls = getSituationalImageUrls(problems);

  if (imageUrls.length === 0) {
    return;
  }

  await ExpoImage.prefetch(imageUrls, 'memory-disk')
    .then(() => undefined)
    .catch((error: unknown) => {
      console.warn('[student-app] failed to preload situational assets', error);
    });
}

function getSituationalImageUrls(problems: readonly SituationalSpeakingProblem[]) {
  const imageUrls = new Set<string>();

  problems.forEach((problem) => {
    addImageSourceUri(imageUrls, problem.contextImage);
  });

  return [...imageUrls];
}

function addImageSourceUri(imageUrls: Set<string>, source: ImageSourcePropType) {
  if (typeof source === 'number') {
    return;
  }

  if (Array.isArray(source)) {
    source.forEach((item) => addImageSourceUri(imageUrls, item));
    return;
  }

  if (typeof source.uri === 'string' && source.uri.length > 0) {
    imageUrls.add(source.uri);
  }
}
