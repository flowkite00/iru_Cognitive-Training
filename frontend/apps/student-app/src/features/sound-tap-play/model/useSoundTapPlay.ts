import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import nonTargetBeepSource from '@/assets/sounds/sound-tap/non-target-beep.wav';
import targetBeepSource from '@/assets/sounds/sound-tap/target-beep.wav';
import {
  getPayloadLevels,
  optionalNumber,
  requireArray,
  requireBoolean,
  requirePositiveNumber,
  requireRecord,
} from '@/src/features/session-flow/model/backendPayload';
import {
  createResultTiming,
  toBackendTimestamp,
} from '@/src/features/session-flow/model/resultTiming';
import {
  getBackendTrainingGameLevels,
  saveAssignedTrainingGameResults,
  setActiveAttentionResultOrderNo,
} from '@/src/features/session-flow/model/store';
import { useTotalTimeLimit } from '@/src/features/session-flow/model/useTotalTimeLimit';
import type {
  GameLayoutTimerStatePair,
  GameProblemResult,
} from '@/src/features/session-flow/types';
import { stopAndRemoveAudioPlayer } from '@/src/shared/audio';

import type { SoundTapPhase, SoundTapTrial, SoundTapTrialResult } from './types';

const TRANSITION_MS = 450;
const SIGNAL_BEEP_MS = 500;
const TARGET_BEEP_GAIN = 0.08;
const NON_TARGET_BEEP_GAIN = 0.14;
const TARGET_IMAGE_SIZE_PERCENT = 48;
const TARGET_POSITION_MARGIN_PERCENT = 6;
const TARGET_POSITION_MIN = TARGET_POSITION_MARGIN_PERCENT;
const TARGET_POSITION_MAX =
  100 - TARGET_IMAGE_SIZE_PERCENT - TARGET_POSITION_MARGIN_PERCENT;

type TargetPosition = {
  left: `${number}%`;
  top: `${number}%`;
};

type NativeBeepPlayers = {
  target: AudioPlayer;
  nonTarget: AudioPlayer;
};

type StartSoundTapGameOptions = {
  startPaused?: boolean;
};

type SoundTapSession = {
  responseTimeMs: number;
  totalTimeLimitMs: number;
  trials: SoundTapTrial[];
};

type TimedSoundTapTrialResult = SoundTapTrialResult & {
  signalStartedAt: number | null;
  submittedAt: number;
  trialStartedAt: number | null;
};

export type SoundTapSummary = {
  correctCount: number;
  omissionCount: number;
  prematureCount: number;
  falseAlarmCount: number;
  meanReactionTimeMs: number | null;
};

export type SoundTapFeedback = {
  isCorrect: boolean;
  message: string;
};

export type UseSoundTapPlayResult = {
  currentTrial: SoundTapTrial | null;
  layoutTimer: GameLayoutTimerStatePair;
  phase: SoundTapPhase;
  lastFeedback: SoundTapFeedback | null;
  remainingCount: number;
  responseTimeMs: number;
  targetPosition: TargetPosition;
  isGoSignal: boolean;
  isPaused: boolean;
  summary: SoundTapSummary;
  startGame: (options?: StartSoundTapGameOptions) => void;
  handleTap: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  skipGame: () => void;
};

export type UseSoundTapPlayOptions = {
  disableResponseLimit?: boolean;
  persistResults?: boolean;
  session?: SoundTapSession;
  transitionMs?: number;
};

const randomPercent = () =>
  `${Math.floor(Math.random() * (TARGET_POSITION_MAX - TARGET_POSITION_MIN + 1)) + TARGET_POSITION_MIN}%` as const;

const createTargetPosition = (): TargetPosition => ({
  left: randomPercent(),
  top: randomPercent(),
});

const createAudioContext = () => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const AudioContextCtor = window.AudioContext ?? window.webkitAudioContext;

    return AudioContextCtor ? new AudioContextCtor() : null;
  }

  return null;
};

const createNativeBeepPlayers = (): NativeBeepPlayers | null => {
  if (Platform.OS === 'web') {
    return null;
  }

  const target = createAudioPlayer(targetBeepSource, { keepAudioSessionActive: true });
  const nonTarget = createAudioPlayer(nonTargetBeepSource, { keepAudioSessionActive: true });
  nonTarget.volume = 1;

  return {
    target,
    nonTarget,
  };
};

const disposeNativeBeepPlayers = (players: NativeBeepPlayers | null) => {
  stopAndRemoveAudioPlayer(players?.target);
  stopAndRemoveAudioPlayer(players?.nonTarget);
};

const playNativeSignal = (
  go: boolean,
  players: NativeBeepPlayers | null,
  canPlay: () => boolean,
) => {
  const player = go ? players?.target : players?.nonTarget;

  if (!player) {
    if (canPlay()) {
      Haptics.impactAsync(go ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Soft);
    }
    return;
  }

  player.pause();
  void player.seekTo(0).then(() => {
    if (!canPlay()) {
      return;
    }

    player.play();
  }).catch(() => {
    // The route may blur and dispose the player while a signal is being rewound.
  });
};

const playSignal = (
  go: boolean,
  audioContext: AudioContext | null,
  nativePlayers: NativeBeepPlayers | null,
  canPlay: () => boolean,
) => {
  if (!canPlay()) {
    return;
  }

  if (audioContext) {
    void audioContext.resume();

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;
    const durationSeconds = SIGNAL_BEEP_MS / 1000;
    const peakGain = go ? TARGET_BEEP_GAIN : NON_TARGET_BEEP_GAIN;

    oscillator.type = 'sine';
    oscillator.frequency.value = go ? 880 : 260;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.01);
    gain.gain.setValueAtTime(peakGain, now + durationSeconds - 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSeconds);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + durationSeconds);
    return;
  }

  playNativeSignal(go, nativePlayers, canPlay);
};

const createSummary = (results: SoundTapTrialResult[]): SoundTapSummary => {
  const goHitResults = results.filter((result) => result.go && result.reactionTimeMs !== null && result.correct);
  const meanReactionTimeMs =
    goHitResults.length > 0
      ? Math.round(
          goHitResults.reduce((sum, result) => sum + (result.reactionTimeMs ?? 0), 0) / goHitResults.length,
        )
      : null;

  return {
    correctCount: results.filter((result) => result.correct).length,
    omissionCount: results.filter((result) => result.errorType === 'omission').length,
    prematureCount: results.filter((result) => result.errorType === 'premature').length,
    falseAlarmCount: results.filter((result) => result.errorType === 'false_alarm').length,
    meanReactionTimeMs,
  };
};

export function useSoundTapPlay(options: UseSoundTapPlayOptions = {}): UseSoundTapPlayResult {
  const {
    disableResponseLimit = false,
    persistResults = true,
    session: sessionOverride,
    transitionMs = TRANSITION_MS,
  } = options;
  const session = useMemo(
    () => sessionOverride ?? readBackendSoundTapSession(),
    [sessionOverride],
  );
  const [phase, setPhase] = useState<SoundTapPhase>('intro');
  const [trials, setTrials] = useState<SoundTapTrial[]>(session.trials);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [targetPosition, setTargetPosition] = useState<TargetPosition>(() => createTargetPosition());
  const [results, setResults] = useState<TimedSoundTapTrialResult[]>([]);
  const [lastFeedback, setLastFeedback] = useState<SoundTapFeedback | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentIndexRef = useRef(0);
  const signalStartedAtRef = useRef<number | null>(null);
  const trialStartedAtRef = useRef<number | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const stepRemainingMsRef = useRef(0);
  const stepStartedAtRef = useRef<number | null>(null);
  const stepKeyRef = useRef<string | null>(null);
  const pauseStartedAtRef = useRef<number | null>(null);
  const hasRespondedRef = useRef(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const nativeBeepPlayersRef = useRef<NativeBeepPlayers | null>(null);
  const isPausedRef = useRef(false);
  const signalPlaybackTokenRef = useRef(0);
  const resultsRef = useRef<TimedSoundTapTrialResult[]>([]);

  useFocusEffect(
    useCallback(() => {
      return () => {
        disposeNativeBeepPlayers(nativeBeepPlayersRef.current);
        nativeBeepPlayersRef.current = null;
      };
    }, []),
  );

  const currentTrial = trials[currentIndex] ?? null;
  const remainingCount = phase === 'done' ? 0 : Math.max(trials.length - currentIndex, 0);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    const activeOrderNo =
      currentTrial && !isPaused && (phase === 'waiting' || phase === 'signal')
        ? currentIndex + 1
        : null;

    setActiveAttentionResultOrderNo('attention', activeOrderNo);

    return () => setActiveAttentionResultOrderNo('attention', null);
  }, [currentIndex, currentTrial, isPaused, phase]);

  const clearScheduledStep = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    stepStartedAtRef.current = null;
  };

  const pauseScheduledStep = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    if (stepStartedAtRef.current !== null) {
      stepRemainingMsRef.current = Math.max(
        stepRemainingMsRef.current - (Date.now() - stepStartedAtRef.current),
        0,
      );
      stepStartedAtRef.current = null;
    }
  };

  const readStepDuration = (key: string, durationMs: number) => {
    if (stepKeyRef.current !== key) {
      stepKeyRef.current = key;
      stepRemainingMsRef.current = durationMs;
    }

    return Math.max(stepRemainingMsRef.current, 0);
  };

  const appendResult = (result: SoundTapTrialResult) => {
    const submittedAt = Date.now();
    const nextResult = {
      ...result,
      signalStartedAt: signalStartedAtRef.current,
      submittedAt,
      trialStartedAt: trialStartedAtRef.current,
    };

    resultsRef.current = [...resultsRef.current, nextResult];
    setResults(resultsRef.current);
  };

  const moveToNextTrial = () => {
    setCurrentIndex((prevIndex) => {
      const nextIndex = prevIndex + 1;

      if (nextIndex >= trials.length) {
        setPhase('done');
        return prevIndex;
      }

      setLastFeedback(null);
      setTargetPosition(createTargetPosition());
      trialStartedAtRef.current = Date.now();
      setPhase('waiting');
      return nextIndex;
    });
  };

  const completeTrial = (result: SoundTapTrialResult) => {
    if (hasRespondedRef.current) {
      return;
    }

    hasRespondedRef.current = true;
    appendResult(result);
    setLastFeedback(toFeedback(result));
    clearScheduledStep();
    setPhase('transition');
  };

  const startGame = (startOptions: StartSoundTapGameOptions = {}) => {
    clearScheduledStep();
    signalPlaybackTokenRef.current += 1;
    if (Platform.OS === 'web' && !audioContextRef.current) {
      audioContextRef.current = createAudioContext();
    }

    if (Platform.OS !== 'web' && !nativeBeepPlayersRef.current) {
      void setAudioModeAsync({
        interruptionMode: 'mixWithOthers',
        playsInSilentMode: true,
      });
      nativeBeepPlayersRef.current = createNativeBeepPlayers();
    }

    void audioContextRef.current?.resume();
    setTrials(session.trials);
    setCurrentIndex(0);
    resultsRef.current = [];
    setResults([]);
    setLastFeedback(null);
    const shouldStartPaused = startOptions.startPaused === true;
    isPausedRef.current = shouldStartPaused;
    setIsPaused(shouldStartPaused);
    if (persistResults) {
      saveAssignedTrainingGameResults('attention', []);
    }
    setTargetPosition(createTargetPosition());
    hasRespondedRef.current = false;
    signalStartedAtRef.current = null;
    stepKeyRef.current = null;
    stepRemainingMsRef.current = 0;
    pauseStartedAtRef.current = null;
    const startedAt = Date.now();
    gameStartedAtRef.current = startedAt;
    trialStartedAtRef.current = startedAt;
    setPhase('waiting');
  };

  const handleTap = () => {
    if (
      isPaused ||
      !currentTrial ||
      phase === 'intro' ||
      phase === 'done' ||
      phase === 'transition'
    ) {
      return;
    }

    if (phase === 'waiting') {
      completeTrial({
        correct: false,
        difficultyLevel: currentTrial.difficultyLevel,
        errorType: 'premature',
        go: currentTrial.go,
        jitterMs: currentTrial.jitterMs,
        order: currentTrial.order,
        reactionTimeMs: null,
        responseTimeMs: currentTrial.responseTimeMs,
      });
      return;
    }

    const reactionTimeMs =
      signalStartedAtRef.current === null ? null : Math.max(0, Date.now() - signalStartedAtRef.current);

    completeTrial({
      correct: currentTrial.go,
      difficultyLevel: currentTrial.difficultyLevel,
      errorType: currentTrial.go ? 'none' : 'false_alarm',
      go: currentTrial.go,
      jitterMs: currentTrial.jitterMs,
      order: currentTrial.order,
      reactionTimeMs,
      responseTimeMs: currentTrial.responseTimeMs,
    });
  };

  const finishSessionDueToTime = () => {
    if (isPaused || phase === 'intro' || phase === 'done') {
      return;
    }

    clearScheduledStep();

    if (currentTrial && phase === 'signal' && !hasRespondedRef.current) {
      hasRespondedRef.current = true;
      appendResult({
        correct: !currentTrial.go,
        difficultyLevel: currentTrial.difficultyLevel,
        errorType: currentTrial.go ? 'omission' : 'none',
        go: currentTrial.go,
        jitterMs: currentTrial.jitterMs,
        order: currentTrial.order,
        reactionTimeMs: null,
        responseTimeMs: currentTrial.responseTimeMs,
      });
    }

    setPhase('done');
  };

  const skipGame = () => {
    if (phase === 'intro' || phase === 'done') {
      return;
    }

    clearScheduledStep();
    signalPlaybackTokenRef.current += 1;
    nativeBeepPlayersRef.current?.target.pause();
    nativeBeepPlayersRef.current?.nonTarget.pause();
    const submittedAt = Date.now();
    const nextResults = [...resultsRef.current];

    for (let index = nextResults.length; index < trials.length; index += 1) {
      const trial = trials[index];

      if (!trial) {
        continue;
      }

      nextResults.push({
        correct: false,
        difficultyLevel: trial.difficultyLevel,
        errorType: trial.go ? 'omission' : 'false_alarm',
        go: trial.go,
        jitterMs: trial.jitterMs,
        order: trial.order,
        reactionTimeMs: null,
        responseTimeMs: trial.responseTimeMs,
        signalStartedAt: null,
        submittedAt,
        trialStartedAt: index === currentIndex ? trialStartedAtRef.current : submittedAt,
      });
    }

    resultsRef.current = nextResults;
    setResults(nextResults);
    setIsPaused(false);
    setPhase('done');
  };

  const pauseGame = useCallback(() => {
    if (isPaused || phase === 'intro' || phase === 'done') {
      return;
    }

    pauseScheduledStep();
    signalPlaybackTokenRef.current += 1;
    nativeBeepPlayersRef.current?.target.pause();
    nativeBeepPlayersRef.current?.nonTarget.pause();
    void audioContextRef.current?.suspend?.();
    pauseStartedAtRef.current = Date.now();
    setIsPaused(true);
  }, [isPaused, phase]);

  const resumeGame = () => {
    if (phase === 'intro' || phase === 'done') {
      return;
    }

    void audioContextRef.current?.resume?.();
    const pauseStartedAt = pauseStartedAtRef.current;
    if (pauseStartedAt !== null) {
      const pauseDurationMs = Date.now() - pauseStartedAt;
      if (trialStartedAtRef.current !== null) {
        trialStartedAtRef.current += pauseDurationMs;
      }
      if (signalStartedAtRef.current !== null) {
        signalStartedAtRef.current += pauseDurationMs;
      }
      if (gameStartedAtRef.current !== null) {
        gameStartedAtRef.current += pauseDurationMs;
      }
    }
    pauseStartedAtRef.current = null;
    setIsPaused(false);
  };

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
    isRunning: !disableResponseLimit && !isPaused && phase !== 'intro' && phase !== 'done',
    onExpire: finishSessionDueToTime,
    preserveRemainingOnStop: true,
    resetKey: 'sound-tap-session',
  });

  useEffect(() => {
    clearScheduledStep();

    if (isPaused) {
      return clearScheduledStep;
    }

    if (!currentTrial) {
      if (phase !== 'intro') {
        const doneTimer = setTimeout(() => {
          setPhase('done');
        }, 0);

        return () => {
          clearTimeout(doneTimer);
          clearScheduledStep();
        };
      }

      return clearScheduledStep;
    }

    if (phase === 'waiting') {
      hasRespondedRef.current = false;
      signalStartedAtRef.current = null;
      trialStartedAtRef.current = Date.now();
      timeoutRef.current = setTimeout(() => {
        const playbackToken = signalPlaybackTokenRef.current;
        signalStartedAtRef.current = Date.now();
        setPhase('signal');
        playSignal(
          currentTrial.go,
          audioContextRef.current,
          nativeBeepPlayersRef.current,
          () => signalPlaybackTokenRef.current === playbackToken && !isPausedRef.current,
        );
      }, readStepDuration(`${currentIndexRef.current}:waiting`, currentTrial.jitterMs));
      stepStartedAtRef.current = Date.now();
    }

    if (phase === 'signal') {
      if (disableResponseLimit && currentTrial.go) {
        return clearScheduledStep;
      }

      timeoutRef.current = setTimeout(() => {
        completeTrial({
          correct: !currentTrial.go,
          difficultyLevel: currentTrial.difficultyLevel,
          errorType: currentTrial.go ? 'omission' : 'none',
          go: currentTrial.go,
          jitterMs: currentTrial.jitterMs,
          order: currentTrial.order,
          reactionTimeMs: null,
          responseTimeMs: currentTrial.responseTimeMs,
        });
      }, readStepDuration(`${currentIndexRef.current}:signal`, currentTrial.responseTimeMs));
      stepStartedAtRef.current = Date.now();
    }

    if (phase === 'transition') {
      timeoutRef.current = setTimeout(
        moveToNextTrial,
        readStepDuration(`${currentIndexRef.current}:transition`, transitionMs),
      );
      stepStartedAtRef.current = Date.now();
    }

    return clearScheduledStep;
    // Timers intentionally capture the current trial snapshot for the scheduled phase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrial, disableResponseLimit, isPaused, phase, transitionMs]);

  useEffect(() => {
    return () => {
      disposeNativeBeepPlayers(nativeBeepPlayersRef.current);
      nativeBeepPlayersRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (phase === 'done') {
      if (persistResults) {
        saveAssignedTrainingGameResults(
          'attention',
          results.map((result, index) =>
            toSoundTapProblemResult(result, index, gameStartedAtRef.current),
          ),
        );
      }
    }
  }, [persistResults, phase, results]);

  const summary = useMemo(() => createSummary(results), [results]);

  return {
    currentTrial,
    layoutTimer: {
      question: {
        durationMs: disableResponseLimit ? null : currentTrial?.responseTimeMs ?? session.responseTimeMs,
        isRunning: !disableResponseLimit && !isPaused && phase === 'signal',
        resetKey: `${currentIndex}-signal`,
      },
      total: {
        durationMs: disableResponseLimit ? null : session.totalTimeLimitMs,
        isRunning: !disableResponseLimit && !isPaused && phase !== 'intro' && phase !== 'done',
        resetKey: 'sound-tap-session',
      },
    },
    phase,
    remainingCount,
    responseTimeMs: currentTrial?.responseTimeMs ?? session.responseTimeMs,
    targetPosition,
    isGoSignal: currentTrial?.go ?? true,
    isPaused,
    lastFeedback,
    summary,
    startGame,
    handleTap,
    pauseGame,
    resumeGame,
    skipGame,
  };
}

function toFeedback(result: SoundTapTrialResult): SoundTapFeedback {
  if (result.correct && result.go) {
    return {
      isCorrect: true,
      message: '맞았어요! 사탕 소리가 나면 바로 탭해요.',
    };
  }

  if (result.correct && !result.go) {
    return {
      isCorrect: true,
      message: '맞았어요! 아이스크림 소리는 탭하지 않고 기다려요.',
    };
  }

  if (result.errorType === 'premature') {
    return {
      isCorrect: false,
      message: '아직 소리가 나기 전이에요. 소리를 듣고 탭해요.',
    };
  }

  if (result.errorType === 'false_alarm') {
    return {
      isCorrect: false,
      message: '아이스크림 소리에는 탭하지 않고 기다려요.',
    };
  }

  return {
    isCorrect: false,
    message: '사탕 소리가 나면 바로 탭해요.',
  };
}

function readBackendSoundTapSession(): SoundTapSession {
  const payloadLevels = getPayloadLevels(getBackendTrainingGameLevels('attention'), 'TAP_ON_SOUND');
  const trials = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
    const context = `TAP_ON_SOUND.levels[${levelIndex}].payload`;
    const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel;
    const responseTimeMs = requirePositiveNumber(payload, 'responseTimeMs', context);
    const questions = requireArray(payload.questions, `${context}.questions`);

    return questions.map((question, index) =>
      toSoundTapTrial(
        question,
        index,
        difficultyLevel,
        responseTimeMs,
        `${context}.questions[${index}]`,
      ),
    );
  });

  if (trials.length === 0) {
    throw new Error('TAP_ON_SOUND: backend questions are empty.');
  }

  return {
    responseTimeMs: trials[0].responseTimeMs,
    totalTimeLimitMs: trials.reduce(
      (sum, trial) => sum + trial.jitterMs + trial.responseTimeMs + TRANSITION_MS,
      0,
    ),
    trials,
  };
}

function toSoundTapTrial(
  question: unknown,
  index: number,
  difficultyLevel: number,
  responseTimeMs: number,
  context: string,
): SoundTapTrial {
  const backendQuestion = requireRecord(question, context);

  return {
    difficultyLevel,
    go: requireBoolean(backendQuestion, 'go', context),
    jitterMs: requirePositiveNumber(backendQuestion, 'jitterMs', context),
    order: optionalNumber(backendQuestion, 'order') ?? index + 1,
    responseTimeMs,
  };
}

function toSoundTapProblemResult(
  result: TimedSoundTapTrialResult,
  index: number,
  gameStartedAt: number | null,
): GameProblemResult {
  const response = result.errorType === 'premature' || result.reactionTimeMs !== null;
  const orderStartedAt = result.signalStartedAt ?? result.trialStartedAt ?? result.submittedAt;
  const durationMs = Math.max(
    0,
    result.submittedAt - orderStartedAt,
  );

  return {
    answerChangeCount: 0,
    durationMs,
    isCorrect: result.correct,
    orderNo: index + 1,
    presentedPayload: JSON.stringify(result),
    problemId: null,
    resultPayload: {
      difficultyLevel: result.difficultyLevel,
      durationMs,
      errorType: result.errorType,
      go: result.go,
      jitterMs: result.jitterMs,
      orderStartedAt: toBackendTimestamp(orderStartedAt),
      orderSubmittedAt: toBackendTimestamp(result.submittedAt),
      reactionTimeMs: result.reactionTimeMs,
      response,
      responseTimeMs: result.responseTimeMs,
      trialIndex: index + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: response ? 'TAP' : 'NONE',
    ...createResultTiming({
      gameStartedAt,
      submittedAt: result.submittedAt,
      trialStartedAt: orderStartedAt,
    }),
  };
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}
