import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioSource,
  type AudioPlayer,
  type AudioStatus,
} from 'expo-audio';
import { Image as ExpoImage } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';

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

import type {
  SituationalChoiceKind,
  SituationalSpeakingChoice,
  SituationalSpeakingLevel,
  SituationalSpeakingProblem,
} from './types';

const SELECTED_HOLD_MS = 900;
const SITUATIONAL_ASSET_PREFETCH_TIMEOUT_MS = 5000;
const AUDIO_PLAYBACK_START_TIMEOUT_MS = 8000;

type SituationalAudioSource = NonNullable<AudioSource>;

type SituationalSpeakingSession = {
  problems: SituationalSpeakingProblem[];
  totalTimeLimitMs: number;
};

export type UseSituationalSpeakingPlayResult = {
  choices: SituationalSpeakingChoice[];
  completeRound: (choice?: SituationalSpeakingChoice) => void;
  currentProblem: SituationalSpeakingProblem;
  isQuestionReady: boolean;
  layoutTimer: GameLayoutTimerStatePair;
  phase: 'intro' | 'playing' | 'done';
  isPreparingAssets: boolean;
  remainingCount: number;
  resetSession: () => void;
  selectedChoice: SituationalSpeakingChoice | null;
  selectedChoiceId: string | null;
  sessionEnded: boolean;
  startGame: () => void;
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
  const [totalRemainingMs, setTotalRemainingMs] = useState(session.totalTimeLimitMs);

  const roundSettledRef = useRef(false);
  const roundTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedHoldTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioPlaybackStartTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const roundStartedAtRef = useRef<number | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const totalRemainingMsRef = useRef(session.totalTimeLimitMs);
  const totalTimerStartedAtRef = useRef<number | null>(null);
  const audioPlayerRef = useRef<AudioPlayer | null>(null);
  const audioStatusSubscriptionRef = useRef<ReturnType<AudioPlayer['addListener']> | null>(null);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);
  const completeRoundRef = useRef<(choice?: SituationalSpeakingChoice) => void>(() => undefined);
  const finishSessionDueToTimeRef = useRef<() => void>(() => undefined);
  const preloadedRef = useRef(false);
  const isQuestionReadyRef = useRef(false);
  const sessionEndedRef = useRef(false);

  const currentProblem = sessionProblems[Math.min(roundIndex, sessionProblems.length - 1)];
  const choices = currentProblem.choices;
  const selectedChoice = choices.find((choice) => choice.id === selectedChoiceId) ?? null;

  useEffect(() => {
    setActiveAttentionResultOrderNo(
      'language',
      hasStarted && !sessionEnded && isQuestionReady ? roundIndex + 1 : null,
    );

    return () => setActiveAttentionResultOrderNo('language', null);
  }, [hasStarted, isQuestionReady, roundIndex, sessionEnded]);

  useEffect(() => {
    sessionEndedRef.current = sessionEnded;
  }, [sessionEnded]);

  const preloadProblemAssets = useCallback(async () => {
    if (preloadedRef.current) {
      return;
    }

    await Promise.race([
      preloadSituationalImages(sessionProblems),
      new Promise<void>((resolve) => {
        setTimeout(resolve, SITUATIONAL_ASSET_PREFETCH_TIMEOUT_MS);
      }),
    ]);

    preloadedRef.current = true;
  }, [sessionProblems]);

  const updateQuestionReady = useCallback((nextValue: boolean) => {
    isQuestionReadyRef.current = nextValue;
    setIsQuestionReady(nextValue);
  }, []);

  const clearTimers = useCallback(() => {
    if (roundTimeoutRef.current) {
      clearTimeout(roundTimeoutRef.current);
      roundTimeoutRef.current = null;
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

  const clearAudioPlaybackStartTimeout = useCallback(() => {
    if (audioPlaybackStartTimeoutRef.current) {
      clearTimeout(audioPlaybackStartTimeoutRef.current);
      audioPlaybackStartTimeoutRef.current = null;
    }
  }, []);

  const clearAudioStatusSubscription = useCallback(() => {
    if (audioStatusSubscriptionRef.current) {
      audioStatusSubscriptionRef.current.remove();
      audioStatusSubscriptionRef.current = null;
    }
  }, []);

  const stopProblemAudio = useCallback(() => {
    clearAudioPlaybackStartTimeout();
    clearAudioStatusSubscription();

    if (!audioPlayerRef.current) {
      return;
    }

    audioPlayerRef.current.pause();
    audioPlayerRef.current.remove();
    audioPlayerRef.current = null;
  }, [clearAudioPlaybackStartTimeout, clearAudioStatusSubscription]);

  useFocusEffect(
    useCallback(() => {
      return () => {
        stopProblemAudio();
      };
    }, [stopProblemAudio]),
  );

  const startQuestionTimer = useCallback(
    (problem: SituationalSpeakingProblem) => {
      if (roundSettledRef.current || sessionEndedRef.current) {
        return;
      }

      if (roundTimeoutRef.current) {
        clearTimeout(roundTimeoutRef.current);
        roundTimeoutRef.current = null;
      }

      roundStartedAtRef.current = Date.now();
      updateQuestionReady(true);
      startTotalTimer();
      roundTimeoutRef.current = setTimeout(() => {
        completeRoundRef.current();
      }, problem.answerTimeMs);
    },
    [startTotalTimer, updateQuestionReady],
  );

  const playSituationalAudio = useCallback(
    ({
      onComplete,
      problem,
      source,
      sourceLabel,
    }: {
      onComplete: () => void;
      problem: SituationalSpeakingProblem;
      source: SituationalAudioSource;
      sourceLabel: string;
    }) => {
      stopProblemAudio();

      void setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: false,
      });

      try {
        const player = createAudioPlayer(source, {
          keepAudioSessionActive: true,
          updateInterval: 100,
        });
        let hasCompletedAudio = false;
        let hasObservedPlayback = false;

        const completeAudio = () => {
          if (hasCompletedAudio) {
            return;
          }

          hasCompletedAudio = true;
          clearAudioPlaybackStartTimeout();
          clearAudioStatusSubscription();

          if (audioPlayerRef.current === player) {
            player.remove();
            audioPlayerRef.current = null;
          }

          onComplete();
        };

        audioStatusSubscriptionRef.current = player.addListener(
          'playbackStatusUpdate',
          (status: AudioStatus) => {
            hasObservedPlayback =
              hasObservedPlayback || status.playing || status.currentTime > 0 || status.duration > 0;

            if (hasObservedPlayback) {
              clearAudioPlaybackStartTimeout();
            }

            if (
              status.didJustFinish ||
              (status.duration > 0 && status.currentTime >= status.duration)
            ) {
              completeAudio();
            }
          },
        );

        audioPlaybackStartTimeoutRef.current = setTimeout(() => {
          if (hasObservedPlayback) {
            return;
          }

          console.warn('[student-app] situational speaking audio did not start in time', {
            questionId: problem.id,
            source: readAudioSourceForLog(source),
            sourceLabel,
          });
          completeAudio();
        }, AUDIO_PLAYBACK_START_TIMEOUT_MS);

        audioPlayerRef.current = player;
        player.play();
      } catch (error) {
        console.warn('[student-app] failed to play situational speaking audio', {
          error,
          questionId: problem.id,
          source: readAudioSourceForLog(source),
          sourceLabel,
        });
        onComplete();
      }
    },
    [
      clearAudioPlaybackStartTimeout,
      clearAudioStatusSubscription,
      stopProblemAudio,
    ],
  );

  const playQuestionPromptAudio = useCallback(
    (problem: SituationalSpeakingProblem) => {
      playSituationalAudio({
        onComplete: () => startQuestionTimer(problem),
        problem,
        source: situationQuestionPromptAudio,
        sourceLabel: 'local question prompt audio',
      });
    },
    [playSituationalAudio, startQuestionTimer],
  );

  const playProblemAudio = useCallback(
    (problem: SituationalSpeakingProblem) => {
      stopProblemAudio();

      if (!problem.audioUrl) {
        playQuestionPromptAudio(problem);
        return;
      }

      playSituationalAudio({
        onComplete: () => playQuestionPromptAudio(problem),
        problem,
        source: problem.audioUrl,
        sourceLabel: 'backend situation audio',
      });
    },
    [playQuestionPromptAudio, playSituationalAudio, stopProblemAudio],
  );

  const advanceRound = useCallback(() => {
    if (roundIndex >= sessionProblems.length - 1) {
      stopProblemAudio();
      saveAssignedTrainingGameResults('language', resultHistoryRef.current);
      setSessionEnded(true);
      return;
    }

    const nextProblem = sessionProblems[roundIndex + 1];

    setSelectedChoiceId(null);
    setRoundIndex((current) => current + 1);
    updateQuestionReady(false);
    roundSettledRef.current = false;
    roundStartedAtRef.current = null;
    playProblemAudio(nextProblem);
  }, [playProblemAudio, roundIndex, sessionProblems, stopProblemAudio, updateQuestionReady]);

  const completeRound = useCallback(
    (choice?: SituationalSpeakingChoice) => {
      if (!hasStarted || !isQuestionReadyRef.current || roundSettledRef.current || sessionEnded) {
        return;
      }

      roundSettledRef.current = true;
      clearTimers();
      pauseTotalTimer();
      updateQuestionReady(false);
      stopProblemAudio();
      resultHistoryRef.current = [
        ...resultHistoryRef.current,
        toSituationalProblemResult({
          choice: choice ?? null,
          gameStartedAt: gameStartedAtRef.current,
          problem: currentProblem,
          questionStartedAt: roundStartedAtRef.current,
          trialIndex: resultHistoryRef.current.length,
        }),
      ];

      if (choice) {
        setSelectedChoiceId(choice.id);
        selectedHoldTimeoutRef.current = setTimeout(advanceRound, SELECTED_HOLD_MS);
        return;
      }

      advanceRound();
    },
    [
      advanceRound,
      clearTimers,
      currentProblem,
      hasStarted,
      pauseTotalTimer,
      sessionEnded,
      stopProblemAudio,
      updateQuestionReady,
    ],
  );

  useEffect(() => {
    completeRoundRef.current = completeRound;
  }, [completeRound]);

  const startGameAfterPreload = useCallback(async () => {
    clearTimers();
    clearSessionTimer();
    setIsPreparingAssets(true);
    await preloadProblemAssets();
    resultHistoryRef.current = [];
    saveAssignedTrainingGameResults('language', []);
    totalRemainingMsRef.current = session.totalTimeLimitMs;
    totalTimerStartedAtRef.current = null;
    setTotalRemainingMs(session.totalTimeLimitMs);
    setRoundIndex(0);
    setSelectedChoiceId(null);
    setSessionEnded(false);
    setHasStarted(true);
    updateQuestionReady(false);
    roundSettledRef.current = false;
    const startedAt = Date.now();
    gameStartedAtRef.current = startedAt;
    roundStartedAtRef.current = null;
    playProblemAudio(sessionProblems[0]);
    setIsPreparingAssets(false);
  }, [
    clearSessionTimer,
    clearTimers,
    playProblemAudio,
    preloadProblemAssets,
    session.totalTimeLimitMs,
    sessionProblems,
    updateQuestionReady,
  ]);

  const startGame = useCallback(() => {
    if (isPreparingAssets) {
      return;
    }

    void startGameAfterPreload();
  }, [isPreparingAssets, startGameAfterPreload]);

  const finishSessionDueToTime = useCallback(() => {
    if (!hasStarted || sessionEnded) {
      return;
    }

    clearTimers();
    clearSessionTimer();
    totalTimerStartedAtRef.current = null;
    updateQuestionReady(false);
    stopProblemAudio();

    if (!roundSettledRef.current) {
      roundSettledRef.current = true;
      resultHistoryRef.current = [
        ...resultHistoryRef.current,
        toSituationalProblemResult({
          choice: null,
          gameStartedAt: gameStartedAtRef.current,
          problem: currentProblem,
          questionStartedAt: roundStartedAtRef.current,
          trialIndex: resultHistoryRef.current.length,
        }),
      ];
    }

    saveAssignedTrainingGameResults('language', resultHistoryRef.current);
    setSelectedChoiceId(null);
    setSessionEnded(true);
  }, [
    clearSessionTimer,
    clearTimers,
    currentProblem,
    hasStarted,
    sessionEnded,
    stopProblemAudio,
    updateQuestionReady,
  ]);

  useEffect(() => {
    finishSessionDueToTimeRef.current = finishSessionDueToTime;
  }, [finishSessionDueToTime]);

  useEffect(
    () => () => {
      clearTimers();
      clearSessionTimer();
      stopProblemAudio();
    },
    [clearSessionTimer, clearTimers, stopProblemAudio],
  );

  const phase = !hasStarted ? 'intro' : sessionEnded ? 'done' : 'playing';
  const remainingCount = sessionEnded ? 0 : Math.max(sessionProblems.length - roundIndex, 0);

  return {
    choices,
    completeRound,
    currentProblem,
    isQuestionReady,
    layoutTimer: {
      question: {
        durationMs: currentProblem.answerTimeMs,
        isRunning: phase === 'playing' && isQuestionReady && selectedChoiceId === null,
        resetKey: currentProblem.id,
      },
      total: {
        durationMs: totalRemainingMs,
        isRunning: phase === 'playing' && isQuestionReady && selectedChoiceId === null,
        resetKey: 'situational-speaking-session',
      },
    },
    phase,
    isPreparingAssets,
    remainingCount,
    resetSession: startGame,
    selectedChoice,
    selectedChoiceId,
    sessionEnded,
    startGame,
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

  return {
    problems,
    totalTimeLimitMs:
      totalSessionSeconds > 0
        ? totalSessionSeconds * 1000
        : problems.reduce((sum, problem) => sum + problem.answerTimeMs, 0),
  };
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
  trialIndex,
}: {
  choice: SituationalSpeakingChoice | null;
  gameStartedAt: number | null;
  problem: SituationalSpeakingProblem;
  questionStartedAt: number | null;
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

function readAudioSourceForLog(source: SituationalAudioSource) {
  if (typeof source === 'string') {
    return source;
  }

  if (typeof source === 'number') {
    return `local-asset:${source}`;
  }

  return source.uri ?? `local-asset:${source.assetId ?? 'unknown'}`;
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
