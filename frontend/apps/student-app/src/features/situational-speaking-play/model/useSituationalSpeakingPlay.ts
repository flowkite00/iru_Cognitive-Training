import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';

import fallbackContextImage from '@/assets/images/situational-speaking/references/animal-cast-reference.png';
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
} from '@/src/features/session-flow/model/store';
import { useTotalTimeLimit } from '@/src/features/session-flow/model/useTotalTimeLimit';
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

type SituationalSpeakingSession = {
  problems: SituationalSpeakingProblem[];
  totalTimeLimitMs: number;
};

export type UseSituationalSpeakingPlayResult = {
  choices: SituationalSpeakingChoice[];
  completeRound: (choice?: SituationalSpeakingChoice) => void;
  currentProblem: SituationalSpeakingProblem;
  layoutTimer: GameLayoutTimerStatePair;
  phase: 'intro' | 'playing' | 'done';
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

  const roundSettledRef = useRef(false);
  const roundTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedHoldTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const roundStartedAtRef = useRef<number | null>(null);
  const gameStartedAtRef = useRef<number | null>(null);
  const audioPlayerRef = useRef<AudioPlayer | null>(null);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);
  const completeRoundRef = useRef<(choice?: SituationalSpeakingChoice) => void>(() => undefined);

  const currentProblem = sessionProblems[Math.min(roundIndex, sessionProblems.length - 1)];
  const choices = currentProblem.choices;
  const selectedChoice = choices.find((choice) => choice.id === selectedChoiceId) ?? null;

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

  const stopProblemAudio = useCallback(() => {
    if (!audioPlayerRef.current) {
      return;
    }

    audioPlayerRef.current.pause();
    audioPlayerRef.current.remove();
    audioPlayerRef.current = null;
  }, []);

  const playProblemAudio = useCallback(
    (problem: SituationalSpeakingProblem) => {
      stopProblemAudio();

      if (!problem.audioUrl) {
        if (__DEV__) {
          console.warn('[student-app situational audio] missing audio url', {
            questionId: problem.id,
          });
        }
        return;
      }

      void setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: false,
      });

      try {
        if (__DEV__) {
          console.warn('[student-app situational audio] play', {
            questionId: problem.id,
            url: problem.audioUrl,
          });
        }

        const player = createAudioPlayer(problem.audioUrl, {
          keepAudioSessionActive: true,
        });

        audioPlayerRef.current = player;
        player.play();
      } catch (error) {
        console.warn('[student-app] failed to play situational speaking audio', {
          error,
          questionId: problem.id,
        });
      }
    },
    [stopProblemAudio],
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
    roundSettledRef.current = false;
    roundStartedAtRef.current = Date.now();
    roundTimeoutRef.current = setTimeout(() => {
      completeRoundRef.current();
    }, nextProblem.answerTimeMs);
    playProblemAudio(nextProblem);
  }, [playProblemAudio, roundIndex, sessionProblems, stopProblemAudio]);

  const completeRound = useCallback(
    (choice?: SituationalSpeakingChoice) => {
      if (!hasStarted || roundSettledRef.current || sessionEnded) {
        return;
      }

      roundSettledRef.current = true;
      clearTimers();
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
    [advanceRound, clearTimers, currentProblem, hasStarted, sessionEnded, stopProblemAudio],
  );

  useEffect(() => {
    completeRoundRef.current = completeRound;
  }, [completeRound]);

  const startGame = useCallback(() => {
    clearTimers();
    resultHistoryRef.current = [];
    saveAssignedTrainingGameResults('language', []);
    setRoundIndex(0);
    setSelectedChoiceId(null);
    setSessionEnded(false);
    setHasStarted(true);
    roundSettledRef.current = false;
    const startedAt = Date.now();
    gameStartedAtRef.current = startedAt;
    roundStartedAtRef.current = startedAt;
    roundTimeoutRef.current = setTimeout(() => {
      completeRoundRef.current();
    }, sessionProblems[0].answerTimeMs);
    playProblemAudio(sessionProblems[0]);
  }, [clearTimers, playProblemAudio, sessionProblems]);

  const finishSessionDueToTime = useCallback(() => {
    if (!hasStarted || sessionEnded) {
      return;
    }

    clearTimers();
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
  }, [clearTimers, currentProblem, hasStarted, sessionEnded, stopProblemAudio]);

  useTotalTimeLimit({
    durationMs: session.totalTimeLimitMs,
    isRunning: hasStarted && !sessionEnded,
    onExpire: finishSessionDueToTime,
    resetKey: 'situational-speaking-session',
  });

  useEffect(
    () => () => {
      clearTimers();
      stopProblemAudio();
    },
    [clearTimers, stopProblemAudio],
  );

  const phase = !hasStarted ? 'intro' : sessionEnded ? 'done' : 'playing';
  const remainingCount = sessionEnded ? 0 : Math.max(sessionProblems.length - roundIndex, 0);

  return {
    choices,
    completeRound,
    currentProblem,
    layoutTimer: {
      question: {
        durationMs: currentProblem.answerTimeMs,
        isRunning: phase === 'playing' && selectedChoiceId === null,
        resetKey: currentProblem.id,
      },
      total: {
        durationMs: session.totalTimeLimitMs,
        isRunning: phase === 'playing',
        resetKey: 'situational-speaking-session',
      },
    },
    phase,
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
  const questionText =
    optionalString(backendQuestion, 'question') ?? 'Choose the right response.';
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
    situation: questionText,
    speakerA: 'A',
    speakerALine: questionText,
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
